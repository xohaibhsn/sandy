import type { NextApiRequest, NextApiResponse } from 'next';
import pool from '../../lib/db';
import {
  CONTACT_ADDRESS,
  CONTACT_EMAIL,
  FOOTER_COPY,
  PHONE_DISPLAY,
  SITE_NAME,
  WHATSAPP_DIGITS,
} from '../../lib/site';
import {
  isSuperAdminOnlySiteContentKey,
  requirePermission,
  requireSessionPermission,
} from '../../lib/adminPermissions';
import { sanitizeRichHtml } from '../../lib/richHtmlSanitizer';
import {
  assertSafeHttpUrl,
  assertSafeImageUrl,
  assertSafeInternalPath,
  UrlValidationError,
} from '../../lib/urlValidation';
import {
  LOW_STOCK_CONTENT_KEY,
  parseLowStockThreshold,
} from '../../lib/dashboardExtras';
import {
  isOrderProtectionContentKey,
  validateOrderProtectionSetting,
  resetOrderProtectionSettingsCache,
} from '../../lib/orderProtectionSettings';
import {
  isAccountSettingsContentKey,
  validateAccountSetting,
  resetAccountSettingsCache,
} from '../../lib/accountSettings';
import {
  isCustomerEmailSettingsContentKey,
  validateCustomerEmailSetting,
  resetCustomerEmailSettingsCache,
} from '../../lib/customerEmailSettings';
import {
  isShippingSettingsContentKey,
  validateShippingSetting,
  resetShippingSettingsCache,
  SHIPPING_NEEDS_DEFAULT_ZONE_MESSAGE,
  SHIPPING_NEEDS_ACTIVE_ZONE_MESSAGE,
  SHIPPING_RESTRICT_NEEDS_COVERAGE_MESSAGE,
  DELIVERY_OPS_SCHEMA_MISSING_MESSAGE,
  PICKUP_NEEDS_POINT_MESSAGE,
  loadShippingSettings,
} from '../../lib/shippingSettings';
import {
  canEnableRestrict,
  canEnableShipping,
  countActiveDefaultZones,
  countActiveZones,
  hasListedCitiesOrProvinces,
  loadShippingZones,
} from '../../lib/shipping';
import { hasDeliveryOpsSchema, hasShippingSchema } from '../../lib/shippingSchema';
import type { RowDataPacket } from 'mysql2/promise';
import crypto from 'crypto';
import type { AdminSession } from '../../lib/adminAuth';
import { getAdminSession } from '../../lib/adminAuth';
import { filterSiteContentForPublic } from '../../lib/siteContentVisibility';
import { auditFieldDiff, recordAudit } from '../../lib/auditLog';
import {
  assertThemeBatchValid,
  isThemeContentKey,
  validateThemeSetting,
} from '../../lib/theme';
import {
  isMenuContentKey,
  validateMenuSetting,
} from '../../lib/menus';
import {
  isSeoContentKeyName,
  validateSeoOverrideSetting,
} from '../../lib/seoOverrides';

export class ContentValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContentValidationError';
  }
}

/** TipTap / rich-HTML site_content keys — write-time sanitize only these. */
const RICH_HTML_CONTENT_KEYS = new Set([
  'home_features_list',
  'about_description',
  'about_mission',
  'privacy_content',
  'terms_content',
  'refund_content',
]);

/** CMS navigation links that render into href — internal paths only. */
const INTERNAL_LINK_CONTENT_KEYS = new Set([
  'home_hero_btn_link',
  'home_hero_btn2_link',
  'home_view_all_link',
  'cart_empty_link',
  'order_success_track_link',
  'about_cta_btn1_link',
  'about_cta_btn2_link',
  'blog_post_cta_link',
]);

/** External social profile URLs — HTTPS only. */
const SOCIAL_URL_CONTENT_KEYS = new Set([
  'social_instagram',
  'social_facebook',
  'social_tiktok',
]);

/**
 * Authoritative write-time value validation for site_content.
 * Known key policy beats caller-supplied content_type.
 */
function persistSiteContentValue(
  key: string,
  value: unknown,
  callerContentType?: unknown
): string {
  if (key === LOW_STOCK_CONTENT_KEY) {
    const parsed = parseLowStockThreshold(value);
    if (!parsed.ok) {
      throw new ContentValidationError(parsed.error);
    }
    return String(parsed.value);
  }

  if (isOrderProtectionContentKey(key)) {
    const parsed = validateOrderProtectionSetting(key, value);
    if (!parsed.ok) {
      throw new ContentValidationError(parsed.error);
    }
    return parsed.value;
  }

  if (isAccountSettingsContentKey(key)) {
    const parsed = validateAccountSetting(key, value);
    if (!parsed.ok) {
      throw new ContentValidationError(parsed.error);
    }
    return parsed.value;
  }

  if (isCustomerEmailSettingsContentKey(key)) {
    const parsed = validateCustomerEmailSetting(key, value);
    if (!parsed.ok) {
      throw new ContentValidationError(parsed.error);
    }
    return parsed.value;
  }

  if (isShippingSettingsContentKey(key)) {
    const parsed = validateShippingSetting(key, value);
    if (!parsed.ok) {
      throw new ContentValidationError(parsed.error);
    }
    return parsed.value;
  }

  if (isThemeContentKey(key)) {
    const parsed = validateThemeSetting(key, value);
    if (!parsed.ok) {
      throw new ContentValidationError(parsed.error);
    }
    return parsed.value;
  }

  if (isMenuContentKey(key)) {
    const parsed = validateMenuSetting(key, value);
    if (!parsed.ok) {
      throw new ContentValidationError(parsed.error);
    }
    return parsed.value;
  }

  if (isSeoContentKeyName(key)) {
    const parsed = validateSeoOverrideSetting(key, value);
    if (!parsed.ok) {
      throw new ContentValidationError(parsed.error);
    }
    return parsed.value;
  }

  if (RICH_HTML_CONTENT_KEYS.has(key)) {
    return sanitizeRichHtml(value);
  }

  if (INTERNAL_LINK_CONTENT_KEYS.has(key)) {
    if (typeof value !== 'string') {
      throw new UrlValidationError('Invalid URL or path');
    }
    return assertSafeInternalPath(value);
  }

  if (SOCIAL_URL_CONTENT_KEYS.has(key)) {
    return assertSafeHttpUrl(value, { allowEmpty: true });
  }

  const defaults = DEFAULTS.find((d) => d[0] === key);
  const defaultType = (defaults?.[2] as string) || '';
  const suppliedType =
    typeof callerContentType === 'string' ? callerContentType.toLowerCase() : '';

  if (defaultType === 'image' || (!defaults && suppliedType === 'image')) {
    return assertSafeImageUrl(value);
  }

  if (!defaults && suppliedType === 'url') {
    return assertSafeHttpUrl(value, { allowEmpty: true });
  }

  return String(value ?? '');
}

/**
 * Shipping flag write gates (POST single / batch and PUT). Turning any flag off ("0") is always
 * allowed. shipping_enabled = 1 needs exactly one active default zone, OR restrict-to-zones on
 * with >= 1 active zone. shipping_areas_enabled / pickup_enabled = 1 need migration 0010.
 * shipping_restrict_to_zones = 1 needs areas enabled or a zone with listed cities/provinces.
 * pickup_enabled = 1 also needs >= 1 active pickup point.
 */
async function assertShippingEnableAllowed(contentKey: string, safeValue: string): Promise<void> {
  if (!isShippingSettingsContentKey(contentKey) || safeValue !== '1') return;

  if (contentKey === 'shipping_enabled') {
    let schemaOk = false;
    let activeDefaults = 0;
    let activeZones = 0;
    let restrictOn = false;
    try {
      schemaOk = await hasShippingSchema(pool);
      if (schemaOk) {
        activeDefaults = await countActiveDefaultZones(pool);
        activeZones = await countActiveZones(pool);
        resetShippingSettingsCache();
        const settings = await loadShippingSettings();
        restrictOn = settings.shipping_restrict_to_zones;
      }
    } catch {
      schemaOk = false;
    }
    if (
      !schemaOk ||
      !canEnableShipping({
        activeDefaultZones: activeDefaults,
        restrictOn,
        activeZones,
      })
    ) {
      throw new ContentValidationError(
        restrictOn ? SHIPPING_NEEDS_ACTIVE_ZONE_MESSAGE : SHIPPING_NEEDS_DEFAULT_ZONE_MESSAGE
      );
    }
    return;
  }

  if (contentKey === 'shipping_areas_enabled' || contentKey === 'pickup_enabled') {
    let opsOk = false;
    try {
      opsOk = await hasDeliveryOpsSchema(pool);
    } catch {
      opsOk = false;
    }
    if (!opsOk) {
      throw new ContentValidationError(DELIVERY_OPS_SCHEMA_MISSING_MESSAGE);
    }
    if (contentKey === 'pickup_enabled') {
      let activePoints = 0;
      try {
        const [rows] = await pool.query<RowDataPacket[]>(
          'SELECT COUNT(*) AS c FROM pickup_points WHERE active = 1'
        );
        activePoints = Number((Array.isArray(rows) ? rows[0]?.c : 0) || 0);
      } catch {
        activePoints = 0;
      }
      if (activePoints < 1) {
        throw new ContentValidationError(PICKUP_NEEDS_POINT_MESSAGE);
      }
    }
    return;
  }

  if (contentKey === 'shipping_restrict_to_zones') {
    let areasOn = false;
    let listed = false;
    try {
      resetShippingSettingsCache();
      const settings = await loadShippingSettings();
      areasOn = settings.shipping_areas_enabled;
      if (await hasShippingSchema(pool)) {
        const zones = await loadShippingZones(pool);
        listed = hasListedCitiesOrProvinces(zones);
      }
    } catch {
      areasOn = false;
      listed = false;
    }
    if (
      !canEnableRestrict({
        areasEnabled: areasOn,
        hasListedCitiesOrProvinces: listed,
      })
    ) {
      throw new ContentValidationError(SHIPPING_RESTRICT_NEEDS_COVERAGE_MESSAGE);
    }
  }
}

const DEFAULTS = [
  ['site_title', SITE_NAME,'text','settings','Website Title'],
  ['site_tagline','Quality products, delivered across Pakistan','text','settings','Website Tagline'],
  ['site_logo_url','','image','settings','Site Logo'],
  ['favicon_url','/favicon.ico','image','settings','Favicon URL'],
  ['og_default_image','','image','settings','Default OG Share Image'],
  ['whatsapp_number', WHATSAPP_DIGITS,'text','settings','WhatsApp Number'],
  ['whatsapp_icon_url','','image','settings','WhatsApp Button Icon'],
  [LOW_STOCK_CONTENT_KEY, '5', 'text', 'settings', 'Admin low-stock threshold'],
  ['contact_whatsapp', WHATSAPP_DIGITS,'text','settings','WhatsApp Number'],
  ['contact_phone', PHONE_DISPLAY,'text','settings','Phone Number'],
  ['contact_email', CONTACT_EMAIL,'text','settings','Contact Email'],
  ['contact_telegram','','text','settings','Telegram Handle'],
  ['home_top_hero_title','S&Y — Quality products, delivered across Pakistan','text','home','Top Hero Title'],
  ['home_top_hero_subtitle','Handpicked quality, authentic products, fast delivery.','textarea','home','Top Hero Subtitle'],
  ['home_hero_title','Quality products, delivered across Pakistan','text','home','Main Hero Title'],
  ['home_hero_subtitle','S&Y is your Pakistani online store for accessories, gadgets and everyday essentials.','textarea','home','Main Hero Subtitle'],
  ['home_hero_btn_text','Shop Now','text','home','Main Hero Primary Button'],
  ['home_hero_btn_link','/products','text','home','Main Hero Primary Button Link'],
  ['home_hero_btn_show','1','text','home','Show Primary Button'],
  ['home_hero_btn2_text','Learn More','text','home','Main Hero Secondary Button'],
  ['home_hero_btn2_link','/about','text','home','Main Hero Secondary Button Link'],
  ['home_hero_btn2_show','1','text','home','Show Secondary Button'],
  ['home_stat1_num','500+','text','home','Stat 1 Number'],
  ['home_stat1_label','Happy Customers','text','home','Stat 1 Label'],
  ['home_stat2_num','Nationwide','text','home','Stat 2 Number'],
  ['home_stat2_label','Pakistan Delivery','text','home','Stat 2 Label'],
  ['home_stat3_num','24/7','text','home','Stat 3 Number'],
  ['home_stat3_label','WhatsApp Support','text','home','Stat 3 Label'],
  ['home_tagline','Handpicked quality. Fast delivery.','text','home','Tagline'],
  ['home_meta_title','S&Y — Quality products, delivered across Pakistan','text','home','Meta Title'],
  ['home_meta_description','Handpicked quality, authentic products, fast delivery. Shop accessories, gadgets and everyday essentials at S&Y.','textarea','home','Meta Description'],
  ['about_title','About S&Y','text','about','Page Title'],
  ['about_description','S&Y is a Pakistani online store based in Lahore. We started with a simple idea — quality products, honest prices, and delivery you can rely on.','textarea','about','Main Description'],
  ['about_mission','Our mission is to make everyday shopping easier across Pakistan — authentic products, fair prices, and real human support on WhatsApp.','textarea','about','Mission Statement'],
  ['contact_hours','9AM – 10PM, 7 days a week','text','contact','Business Hours'],
  ['contact_address', CONTACT_ADDRESS,'text','contact','Address'],
  ['footer_text', FOOTER_COPY,'textarea','footer','Footer Text'],
  ['footer_tagline','Quality products, delivered across Pakistan','text','footer','Footer Tagline'],
  ['hero_slide_1','','image','settings','Hero Slide 1'],
  ['hero_slide_2','','image','settings','Hero Slide 2'],
  ['hero_slide_3','','image','settings','Hero Slide 3'],
  ['hero_slide_4','','image','settings','Hero Slide 4'],
  ['home_features_list','Authentic, carefully selected products\nNationwide delivery across Pakistan\nCash on Delivery available\nJazzCash, Easypaisa and bank transfer\nWhatsApp support\nEasy returns on faulty items\nNo hidden fees\nSecure checkout\nFast order processing\nQuality you can trust','textarea','home','Service Features Content'],
  ['home_hero_tag','S&Y · Pakistan','text','home','Main Hero Tag'],
  ['home_trust_1_title','Cash on Delivery','text','home','Trust 1 Title'],
  ['home_trust_1_sub','Pay when it arrives','text','home','Trust 1 Subtitle'],
  ['home_trust_2_title','Free Delivery','text','home','Trust 2 Title'],
  ['home_trust_2_sub','Across Pakistan','text','home','Trust 2 Subtitle'],
  ['home_trust_3_title','Authentic Goods','text','home','Trust 3 Title'],
  ['home_trust_3_sub','Handpicked quality','text','home','Trust 3 Subtitle'],
  ['home_trust_4_title','Easy Returns','text','home','Trust 4 Title'],
  ['home_trust_4_sub','Faulty items replaced','text','home','Trust 4 Subtitle'],
  ['about_story_extra','Today we serve customers nationwide, starting with accessories and growing into a multi-category general store — all backed by WhatsApp support from our team in Lahore.\n\nEvery order is personally handled. No bots. No long waits. Just real people who care about getting your order to you quickly and correctly.','textarea','about','Story Extra Paragraphs'],
  ['about_cta_title','Ready to Shop With Us?','text','about','About CTA Title'],
  ['about_cta_sub','Join customers across Pakistan. Fast delivery. Real support.','text','about','About CTA Subtitle'],
  ['about_stat1_num','500+','text','about','About Stat 1 Number'],
  ['about_stat1_label','Happy Customers','text','about','About Stat 1 Label'],
  ['about_stat2_num','99%','text','about','About Stat 2 Number'],
  ['about_stat2_label','Satisfaction Rate','text','about','About Stat 2 Label'],
  ['about_stat3_num','24/7','text','about','About Stat 3 Number'],
  ['about_stat3_label','Support Available','text','about','About Stat 3 Label'],
  ['about_stat4_num','2+','text','about','About Stat 4 Number'],
  ['about_stat4_label','Years in Business','text','about','About Stat 4 Label'],
  ['about_stat5_num','1000+','text','about','About Stat 5 Number'],
  ['about_stat5_label','Orders Fulfilled','text','about','About Stat 5 Label'],
  ['contact_title','Contact Us','text','contact','Contact Page Title'],
  ['contact_subtitle','Have a question or need help? We\'re here for you — reach out anytime.','textarea','contact','Contact Page Subtitle'],
  ['faq_title','Frequently Asked Questions','text','faq','FAQ Page Title'],
  ['faq_subtitle','Find answers to the most common questions about our products and services.','textarea','faq','FAQ Page Subtitle'],
  ['faq_help_title','Still Need Help?','text','faq','FAQ Help Title'],
  ['faq_help_sub','Can\'t find the answer you\'re looking for? Our team is happy to help.','textarea','faq','FAQ Help Subtitle'],
  ['blog_title','S&Y Journal','text','blog','Blog Page Title'],
  ['blog_subtitle','Guides, tips and updates from our team.','textarea','blog','Blog Page Subtitle'],
  ['blog_newsletter_title','Stay in the Loop','text','blog','Blog Newsletter Title'],
  ['blog_newsletter_sub','Get the latest guides, tips and offers delivered to your inbox.','textarea','blog','Blog Newsletter Subtitle'],
  ['privacy_title','Privacy Policy','text','legal','Privacy Title'],
  ['privacy_updated','Last updated: 30 May 2026','text','legal','Privacy Last Updated'],
  ['privacy_content','','textarea','legal','Privacy Policy Body'],
  ['terms_title','Terms & Conditions','text','legal','Terms Title'],
  ['terms_updated','Last updated: 30 May 2026','text','legal','Terms Last Updated'],
  ['terms_content','','textarea','legal','Terms Body'],
  ['refund_title','Refund Policy','text','legal','Refund Title'],
  ['refund_updated','Last updated: 30 May 2026','text','legal','Refund Last Updated'],
  ['refund_content','','textarea','legal','Refund Policy Body'],
  ['site_meta_description','S&Y — a Pakistani online store for accessories, gadgets and everyday products. Handpicked quality, authentic products, fast delivery across Pakistan.','textarea','settings','Default Meta Description'],
  ['site_keywords','S&Y, online store Pakistan, accessories Pakistan, gadgets, buy online Lahore, sandy.com.pk','textarea','settings','SEO Keywords'],
  ['whatsapp_btn_title','Chat on WhatsApp','text','settings','WhatsApp Button Title'],
  ['social_instagram','','url','settings','Instagram URL'],
  ['social_facebook','','url','settings','Facebook URL'],
  ['social_tiktok','','url','settings','TikTok URL'],
  ['nav_home','Home','text','nav','Nav: Home'],
  ['nav_products','Products','text','nav','Nav: Products'],
  ['nav_track','Track Order','text','nav','Nav: Track Order'],
  ['nav_blog','Blog','text','nav','Nav: Blog'],
  ['nav_contact','Contact','text','nav','Nav: Contact'],
  ['nav_cart_label','Cart','text','nav','Nav: Cart Button'],
  ['nav_shop_label','Shop Now','text','nav','Nav: Shop Now Button'],
  ['footer_privacy','Privacy Policy','text','nav','Footer: Privacy'],
  ['footer_terms','Terms & Conditions','text','nav','Footer: Terms'],
  ['footer_refund','Refund Policy','text','nav','Footer: Refund'],
  ['footer_faq','FAQ','text','nav','Footer: FAQ'],
  ['home_view_all_label','View All Products →','text','home','View All Products Label'],
  ['home_view_all_link','/products','text','home','View All Products Link'],
  ['home_search_placeholder','Search products...','text','home','Home Search Placeholder'],
  ['home_search_btn','Search','text','home','Home Search Button'],
  ['home_features_tag','Why Choose Us','text','home','Why Choose Us Tag'],
  ['home_newsletter_placeholder','your@email.com','text','home','Newsletter Placeholder'],
  ['home_newsletter_thanks','Thank you — we will be in touch.','text','home','Newsletter Thank You'],
  ['products_tag','The Collection','text','products','Products Page Tag'],
  ['products_title','All products','text','products','Products Page Title'],
  ['products_banner','Fast delivery across Pakistan. Need help? WhatsApp {phone}.','textarea','products','Products Banner'],
  ['products_empty','No products found.','text','products','Products Empty Text'],
  ['products_min','Min Rs.','text','products','Min Price Label'],
  ['products_max','Max Rs.','text','products','Max Price Label'],
  ['products_apply','Apply','text','products','Apply Filter Button'],
  ['pdp_back','← Back to Products','text','shop','PDP Back Link'],
  ['pdp_pill_cod','Cash on Delivery','text','shop','PDP Pill: COD'],
  ['pdp_pill_delivery','Free delivery','text','shop','PDP Pill: Delivery'],
  ['pdp_pill_region','Pakistan-wide','text','shop','PDP Pill: Region'],
  ['pdp_help','We deliver across Pakistan. Need help? WhatsApp {phone}.','textarea','shop','PDP Help Note'],
  ['pdp_add','Add to cart','text','shop','Add to Cart Label'],
  ['pdp_added','Added to cart','text','shop','Added to Cart Label'],
  ['pdp_remove','Remove from cart','text','shop','Remove from Cart Label'],
  ['pdp_view_cart','View Cart & Checkout →','text','shop','View Cart Link Label'],
  ['pdp_about','About This Product','text','shop','About Section Heading'],
  ['pdp_included','What\'s Included','text','shop','Included Section Heading'],
  ['cart_tag','Your Cart','text','cart','Cart Tag'],
  ['cart_title','My Cart','text','cart','Cart Title'],
  ['checkout_tag','Checkout','text','cart','Checkout Tag'],
  ['checkout_title','Complete Order','text','cart','Checkout Title'],
  ['cart_empty_title','Your cart is empty','text','cart','Empty Cart Title'],
  ['cart_empty_sub','Add some products to get started!','text','cart','Empty Cart Subtitle'],
  ['cart_empty_btn','Browse Products','text','cart','Empty Cart Button'],
  ['cart_empty_link','/','text','cart','Empty Cart Button Link'],
  ['cart_summary','Order Summary','text','cart','Order Summary Heading'],
  ['cart_subtotal','Subtotal','text','cart','Subtotal Label'],
  ['cart_shipping','Shipping','text','cart','Shipping Label'],
  ['cart_shipping_free','Free','text','cart','Free Shipping Label'],
  ['cart_total','Total','text','cart','Total Label'],
  ['cart_checkout_btn','Proceed to Checkout →','text','cart','Checkout Button'],
  ['cart_place_btn','Place Order →','text','cart','Place Order Button'],
  ['cart_placing','Placing Order...','text','cart','Placing Order Label'],
  ['cart_details_heading','Your Details','text','cart','Details Heading'],
  ['cart_pay_heading','Payment Method','text','cart','Payment Heading'],
  ['cart_pay_cod_label','Cash on Delivery (COD)','text','cart','COD Label'],
  ['cart_pay_cod_sub','Pay in cash when your order arrives','text','cart','COD Subtitle'],
  ['cart_pay_jazz_label','JazzCash','text','cart','JazzCash Label'],
  ['cart_pay_jazz_sub','Pay via JazzCash and enter your payment reference','text','cart','JazzCash Subtitle'],
  ['cart_pay_easy_label','Easypaisa','text','cart','Easypaisa Label'],
  ['cart_pay_easy_sub','Pay via Easypaisa and enter your payment reference','text','cart','Easypaisa Subtitle'],
  ['cart_pay_bank_label','Bank Transfer','text','cart','Bank Transfer Label'],
  ['cart_pay_bank_sub','Transfer to our bank and upload your receipt','text','cart','Bank Transfer Subtitle'],
  ['cart_delivery_note','We deliver across Pakistan. You will receive order updates on WhatsApp.','textarea','cart','Delivery Note'],
  ['cart_prepaid_help','Account details will be shared after your order. Enter your payment reference below if you have already paid, or wait for our WhatsApp message with the account number.','textarea','cart','Prepaid Help Text'],
  ['order_success_title','Thank you for your order!','text','cart','Success Title'],
  ['order_success_sub','Your order has been received and is being processed.','textarea','cart','Success Subtitle'],
  ['order_success_wa','Need help? Chat with Support via WhatsApp (Optional)','text','cart','Success WhatsApp CTA'],
  ['order_success_wa_note','This is completely optional — your order is already confirmed and being processed above. Click only if you need immediate assistance.','textarea','cart','Success WhatsApp Note'],
  ['order_success_track','Track My Order →','text','cart','Success Track Button'],
  ['order_success_track_link','/order-tracking','text','cart','Success Track Link'],
  ['tracking_tag','Order Tracking','text','tracking','Tracking Tag'],
  ['tracking_title','Track Your Order','text','tracking','Tracking Title'],
  ['tracking_sub','Enter your Order ID to check the latest status of your order.','textarea','tracking','Tracking Subtitle'],
  ['tracking_placeholder','e.g. FK44-62305','text','tracking','Tracking Placeholder'],
  ['tracking_btn','Track Order','text','tracking','Track Button'],
  ['tracking_help_title','Need Help?','text','tracking','Help Title'],
  ['tracking_help_sub','Can\'t find your order or have a question? Chat with us on WhatsApp.','textarea','tracking','Help Subtitle'],
  ['tracking_help_btn','WhatsApp Us','text','tracking','Help Button'],
  ['about_hero_tag','Our Story','text','about','About Hero Tag'],
  ['about_story_tag','Who We Are','text','about','Story Tag'],
  ['about_story_heading','Built on Trust','text','about','Story Heading'],
  ['about_values_tag','What We Stand For','text','about','Values Tag'],
  ['about_journey_tag','Our Journey','text','about','Journey Tag'],
  ['about_journey_title','How We Grew','text','about','Journey Title'],
  ['about_cta_btn1_text','Browse Products','text','about','CTA Button 1 Text'],
  ['about_cta_btn1_link','/products','text','about','CTA Button 1 Link'],
  ['about_cta_btn2_text','Get In Touch','text','about','CTA Button 2 Text'],
  ['about_cta_btn2_link','/contact','text','about','CTA Button 2 Link'],
  ['about_point1_icon','🇵🇰','text','about','Point 1 Icon'],
  ['about_point1_title','Pakistan Based','text','about','Point 1 Title'],
  ['about_point1_desc','We operate from Lahore and deliver across Pakistan.','textarea','about','Point 1 Description'],
  ['about_point2_icon','🤝','text','about','Point 2 Icon'],
  ['about_point2_title','Personal Service','text','about','Point 2 Title'],
  ['about_point2_desc','Every customer gets direct WhatsApp support from our team.','textarea','about','Point 2 Description'],
  ['about_point3_icon','⚡','text','about','Point 3 Icon'],
  ['about_point3_title','Fast & Reliable','text','about','Point 3 Title'],
  ['about_point3_desc','Orders processed quickly after confirmation.','textarea','about','Point 3 Description'],
  ['about_point4_icon','💰','text','about','Point 4 Icon'],
  ['about_point4_title','Fair Pricing','text','about','Point 4 Title'],
  ['about_point4_desc','No hidden fees. What you see is what you pay.','textarea','about','Point 4 Description'],
  ['about_tl1_year','2026','text','about','Timeline 1 Year'],
  ['about_tl1_icon','🚀','text','about','Timeline 1 Icon'],
  ['about_tl1_title','S&Y launches','text','about','Timeline 1 Title'],
  ['about_tl1_desc','S&Y opened as a Pakistani online store, starting with accessories and nationwide delivery.','textarea','about','Timeline 1 Description'],
  ['about_tl2_year','2026','text','about','Timeline 2 Year'],
  ['about_tl2_icon','📦','text','about','Timeline 2 Icon'],
  ['about_tl2_title','Growing catalogue','text','about','Timeline 2 Title'],
  ['about_tl2_desc','We are expanding into more categories so you can shop everyday essentials in one place.','textarea','about','Timeline 2 Description'],
  ['about_tl3_year','2026','text','about','Timeline 3 Year'],
  ['about_tl3_icon','💬','text','about','Timeline 3 Icon'],
  ['about_tl3_title','WhatsApp support','text','about','Timeline 3 Title'],
  ['about_tl3_desc','Direct WhatsApp support from our Lahore team — real people, fast replies.','textarea','about','Timeline 3 Description'],
  ['about_tl4_year','2026','text','about','Timeline 4 Year'],
  ['about_tl4_icon','🌟','text','about','Timeline 4 Icon'],
  ['about_tl4_title','Nationwide delivery','text','about','Timeline 4 Title'],
  ['about_tl4_desc','Cash on Delivery, JazzCash, Easypaisa and bank transfer across Pakistan.','textarea','about','Timeline 4 Description'],
  ['about_tl5_year','2026','text','about','Timeline 5 Year'],
  ['about_tl5_icon','🛍️','text','about','Timeline 5 Icon'],
  ['about_tl5_title','New website','text','about','Timeline 5 Title'],
  ['about_tl5_desc','Launched our custom-built website with order tracking and easy checkout.','textarea','about','Timeline 5 Description'],
  ['contact_tag','Get In Touch','text','contact','Contact Tag'],
  ['contact_wa_title','WhatsApp','text','contact','WhatsApp Card Title'],
  ['contact_wa_sub','Fastest response','text','contact','WhatsApp Card Subtitle'],
  ['contact_tg_title','Telegram','text','contact','Telegram Card Title'],
  ['contact_tg_sub','Message us anytime','text','contact','Telegram Card Subtitle'],
  ['contact_email_title','Email','text','contact','Email Card Title'],
  ['contact_email_sub','Reply within 24 hours','text','contact','Email Card Subtitle'],
  ['contact_hours_title','Support Hours','text','contact','Hours Card Title'],
  ['contact_hours_sub','7 days a week','text','contact','Hours Card Subtitle'],
  ['contact_address_title','Based In','text','contact','Address Card Title'],
  ['contact_address_sub','Nationwide delivery','text','contact','Address Card Subtitle'],
  ['contact_form_title','Send Us a Message','text','contact','Form Title'],
  ['contact_success_title','Message Sent!','text','contact','Success Title'],
  ['contact_success_sub','Thank you for reaching out. We\'ll get back to you within 24 hours. For urgent queries, please WhatsApp us directly.','textarea','contact','Success Subtitle'],
  ['faq_tag','Help Centre','text','faq','FAQ Tag'],
  ['faq_btn_whatsapp','WhatsApp Us','text','faq','FAQ WhatsApp Button'],
  ['faq_btn_telegram','Telegram','text','faq','FAQ Telegram Button'],
  ['faq_btn_contact','Contact Form','text','faq','FAQ Contact Button'],
  ['blog_tag','Our Blog','text','blog','Blog Tag'],
  ['blog_read_more','Read →','text','blog','Read More Label'],
  ['blog_featured_label','Featured','text','blog','Featured Label'],
  ['blog_newsletter_btn','Subscribe','text','blog','Newsletter Button'],
  ['blog_newsletter_placeholder','your@email.com','text','blog','Newsletter Placeholder'],
  ['blog_newsletter_thanks','You\'re subscribed! Thank you.','text','blog','Newsletter Thank You'],
  ['blog_post_cta_title','Ready to Shop?','text','blog','Post CTA Title'],
  ['blog_post_cta_sub','Browse accessories, gadgets and everyday products delivered across Pakistan.','textarea','blog','Post CTA Subtitle'],
  ['blog_post_cta_btn','View Products →','text','blog','Post CTA Button'],
  ['blog_post_cta_link','/products','text','blog','Post CTA Link'],
  ['blog_post_faq_title','Frequently Asked Questions','text','blog','Post FAQ Heading'],
  ['legal_tag','Legal','text','legal','Legal Tag'],
  ['refund_sum1_title','Physical Products','text','legal','Refund Card 1 Title'],
  ['refund_sum1_text','14-day return window from delivery date','textarea','legal','Refund Card 1 Text'],
  ['refund_sum2_title','Prepaid Orders','text','legal','Refund Card 2 Title'],
  ['refund_sum2_text','Refunds after we confirm the return','textarea','legal','Refund Card 2 Text'],
  ['refund_sum3_title','Faulty Items','text','legal','Refund Card 3 Title'],
  ['refund_sum3_text','Full refund or replacement at no cost','textarea','legal','Refund Card 3 Text'],
  ['refund_sum4_title','Return Postage','text','legal','Refund Card 4 Title'],
  ['refund_sum4_text','Customer\'s responsibility unless item is faulty','textarea','legal','Refund Card 4 Text'],
  ['refund_cta_title','Need Help With a Return?','text','legal','Refund CTA Title'],
  ['refund_cta_sub','Our team is here to help. Contact us via WhatsApp for the fastest response.','textarea','legal','Refund CTA Subtitle'],
  ['refund_cta_btn','WhatsApp Us','text','legal','Refund CTA Button'],
];

/** Settings/flag keys: audited as `setting_change` with { changes: { key: { from, to } } }. */
function isAuditSettingKey(contentKey: unknown): boolean {
  return (
    contentKey === LOW_STOCK_CONTENT_KEY ||
    isOrderProtectionContentKey(contentKey) ||
    isAccountSettingsContentKey(contentKey) ||
    isCustomerEmailSettingsContentKey(contentKey) ||
    isShippingSettingsContentKey(contentKey)
  );
}

/** Best-effort "before" snapshot for the audit diff. Never blocks or fails the write. */
async function loadSiteContentSnapshot(keys: string[]): Promise<Record<string, string | null>> {
  const out: Record<string, string | null> = {};
  const uniq = Array.from(new Set(keys));
  for (const k of uniq) out[k] = null;
  if (!uniq.length) return out;
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT content_key, content_value FROM site_content WHERE content_key IN (?)',
      [uniq]
    );
    for (const r of Array.isArray(rows) ? rows : []) {
      out[String(r.content_key)] = r.content_value == null ? '' : String(r.content_value);
    }
  } catch {
    /* audit-only read; ignore */
  }
  return out;
}

/** Long / rich-HTML values are logged as length + short hash only. */
function describeAuditValue(contentKey: string, value: string | null): unknown {
  if (value === null) return null;
  if (RICH_HTML_CONTENT_KEYS.has(contentKey) || value.length > 120) {
    return { length: value.length, hash: crypto.createHash('sha256').update(value).digest('hex').slice(0, 12) };
  }
  return value;
}

async function auditSiteContentWrite(
  req: NextApiRequest,
  session: AdminSession,
  before: Record<string, string | null>,
  rows: { contentKey: string; safeValue: string | null }[],
  action: 'update' | 'delete'
): Promise<void> {
  const beforeMap: Record<string, unknown> = {};
  const afterMap: Record<string, unknown> = {};
  for (const row of rows) {
    beforeMap[row.contentKey] = describeAuditValue(row.contentKey, before[row.contentKey] ?? null);
    afterMap[row.contentKey] = describeAuditValue(row.contentKey, row.safeValue);
  }
  const keys = rows.map((r) => r.contentKey);
  const isSetting = action === 'update' && keys.some((k) => isAuditSettingKey(k));
  await recordAudit(pool, {
    actor: session,
    action: isSetting ? 'setting_change' : action,
    entityType: 'site_content',
    entityId: keys.length === 1 ? keys[0] : null,
    summary: `${action === 'delete' ? 'Deleted' : 'Updated'} site content: ${keys.join(', ')}`,
    detail: { keys, changes: auditFieldDiff(beforeMap, afterMap) },
    req,
  });
}

/*
 * Schema and default rows come from migrations/0003-admin-schema.sql and
 * migrations/0004-default-content-seed.sql (owner-run). This handler never creates or alters
 * tables and never rewrites existing content. DEFAULTS above only supplies type/label metadata
 * for upserts and write-time validation.
 */

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') {
      const { page } = req.query;
      let query = 'SELECT content_key, content_value, content_type, page_name, label FROM site_content';
      const params: unknown[] = [];
      if (page && page !== 'all') { query += ' WHERE page_name=?'; params.push(page); }
      query += ' ORDER BY id ASC';
      const [rows] = await pool.query<RowDataPacket[]>(query, params);
      const result: Record<string,string> = {};
      for (const r of rows) result[r.content_key] = r.content_value || '';
      // D67: anonymous callers must not receive internal settings keys; staff sessions get everything.
      const { session } = await getAdminSession(req);
      const filtered = filterSiteContentForPublic(result, { isStaff: !!session });
      return res.status(200).json(filtered);
    }

    // Central RBAC (P3b): POST = content/manager keys; PUT/DELETE (arbitrary key upsert/removal,
    // no UI caller) = super_admin only. Writers have no site-content access.
    const session = await requirePermission(
      req,
      res,
      req.method === 'POST' ? 'site_content:write' : 'site_content:manage'
    );
    if (!session) return;


    if (req.method === 'POST') {
      const { key, value, updates } = req.body;

      // Branding / Site Settings keys are super_admin only (matches the Site Settings tab gate).
      const requestedKeys: unknown[] = Array.isArray(updates)
        ? updates.map((u: { key?: unknown } | null) => u?.key)
        : key
          ? [key]
          : [];
      if (
        requestedKeys.some((k) => k && isSuperAdminOnlySiteContentKey(k)) &&
        !requireSessionPermission(session, res, 'site_content:write_branding')
      ) {
        return;
      }
      if (
        requestedKeys.some((k) => k && isOrderProtectionContentKey(k)) &&
        !requireSessionPermission(session, res, 'settings:order_protection')
      ) {
        return;
      }
      if (
        requestedKeys.some(
          (k) => k && (isAccountSettingsContentKey(k) || isCustomerEmailSettingsContentKey(k))
        ) &&
        !requireSessionPermission(session, res, 'settings:accounts')
      ) {
        return;
      }
      if (
        requestedKeys.some((k) => k && isShippingSettingsContentKey(k)) &&
        !requireSessionPermission(session, res, 'settings:shipping')
      ) {
        return;
      }

      const upsert = async (contentKey: string, contentValue: string) => {
        const defaults = DEFAULTS.find((d) => d[0] === contentKey);
        const contentType = (defaults?.[2] as string) || 'text';
        const pageName = (defaults?.[3] as string) || (contentKey.split('_')[0] || 'home');
        const label = (defaults?.[4] as string) || contentKey;
        await pool.query(
          `INSERT INTO site_content (content_key, content_value, content_type, page_name, label)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE content_value = VALUES(content_value), page_name = VALUES(page_name), label = VALUES(label)`,
          [contentKey, contentValue || '', contentType, pageName, label]
        );
      };

      if (updates && Array.isArray(updates)) {
        const prepared: { contentKey: string; safeValue: string }[] = [];
        for (const u of updates) {
          if (!u?.key) continue;
          const contentKey = String(u.key);
          prepared.push({
            contentKey,
            safeValue: persistSiteContentValue(contentKey, u.value),
          });
        }
        // Gate BEFORE any write so a rejected shipping_enabled=1 leaves the whole batch unapplied.
        for (const row of prepared) {
          await assertShippingEnableAllowed(row.contentKey, row.safeValue);
        }
        const themeGate = assertThemeBatchValid(prepared);
        if (!themeGate.ok) {
          throw new ContentValidationError(themeGate.error);
        }
        const auditBefore = await loadSiteContentSnapshot(prepared.map((row) => row.contentKey));
        for (const row of prepared) {
          await upsert(row.contentKey, row.safeValue);
        }
        if (prepared.some((row) => isShippingSettingsContentKey(row.contentKey))) {
          resetShippingSettingsCache();
        }
        if (prepared.some((row) => isOrderProtectionContentKey(row.contentKey))) {
          resetOrderProtectionSettingsCache();
        }
        if (prepared.some((row) => isAccountSettingsContentKey(row.contentKey))) {
          resetAccountSettingsCache();
        }
        if (prepared.some((row) => isCustomerEmailSettingsContentKey(row.contentKey))) {
          resetCustomerEmailSettingsCache();
        }
        if (prepared.length > 0) {
          await auditSiteContentWrite(req, session, auditBefore, prepared, 'update');
        }
      } else if (key) {
        const contentKey = String(key);
        const safeValue = persistSiteContentValue(contentKey, value);
        await assertShippingEnableAllowed(contentKey, safeValue);
        const themeGate = assertThemeBatchValid([{ contentKey, safeValue }]);
        if (!themeGate.ok) {
          throw new ContentValidationError(themeGate.error);
        }
        const auditBefore = await loadSiteContentSnapshot([contentKey]);
        await upsert(contentKey, safeValue);
        if (isShippingSettingsContentKey(contentKey)) {
          resetShippingSettingsCache();
        }
        if (isOrderProtectionContentKey(contentKey)) {
          resetOrderProtectionSettingsCache();
        }
        if (isAccountSettingsContentKey(contentKey)) {
          resetAccountSettingsCache();
        }
        if (isCustomerEmailSettingsContentKey(contentKey)) {
          resetCustomerEmailSettingsCache();
        }
        await auditSiteContentWrite(req, session, auditBefore, [{ contentKey, safeValue }], 'update');
      } else {
        return res.status(400).json({ error: 'No content keys provided' });
      }
      return res.status(200).json({ success: true });
    }

    if (req.method === 'PUT') {
      const { content_key, content_value, content_type, page_name, label } = req.body;
      const key = String(content_key || '');
      const safeValue = persistSiteContentValue(key, content_value, content_type);
      await assertShippingEnableAllowed(key, safeValue);
      const auditBefore = await loadSiteContentSnapshot([key]);
      await pool.query(
        'INSERT INTO site_content (content_key,content_value,content_type,page_name,label) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE content_value=?,label=?',
        [content_key, safeValue, content_type||'text', page_name||'', label||content_key, safeValue, label||content_key]
      );
      if (isAccountSettingsContentKey(key)) {
        resetAccountSettingsCache();
      }
      if (isCustomerEmailSettingsContentKey(key)) {
        resetCustomerEmailSettingsCache();
      }
      if (isShippingSettingsContentKey(key)) {
        resetShippingSettingsCache();
      }
      await auditSiteContentWrite(req, session, auditBefore, [{ contentKey: key, safeValue }], 'update');
      return res.status(200).json({ success: true });
    }

    if (req.method === 'DELETE') {
      const { key } = req.query;
      const deleteKey = String(key ?? '');
      const auditBefore = await loadSiteContentSnapshot([deleteKey]);
      await pool.query('DELETE FROM site_content WHERE content_key=?', [key]);
      if (isAccountSettingsContentKey(key)) {
        resetAccountSettingsCache();
      }
      if (isCustomerEmailSettingsContentKey(key)) {
        resetCustomerEmailSettingsCache();
      }
      if (isShippingSettingsContentKey(key)) {
        resetShippingSettingsCache();
      }
      if (auditBefore[deleteKey] !== null) {
        await auditSiteContentWrite(req, session, auditBefore, [{ contentKey: deleteKey, safeValue: null }], 'delete');
      }
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error: unknown) {
    if (error instanceof UrlValidationError) {
      return res.status(400).json({ error: 'Invalid URL or path' });
    }
    if (error instanceof ContentValidationError) {
      return res.status(400).json({ error: error.message || 'Invalid value' });
    }
    console.error('[api/site-content] request failed', (error as { code?: unknown } | null | undefined)?.code || 'unknown');
    return res.status(500).json({ error: 'Server error' });
  }
}
