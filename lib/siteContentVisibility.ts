/**
 * Site-content keys that must NOT be returned to anonymous GET /api/site-content (D67 / B-01).
 * Authenticated staff sessions still receive the full map (admin Settings tabs).
 */
export const INTERNAL_SITE_CONTENT_KEYS = [
  "advance_delivery_charge",
  "advance_methods",
  "advance_only",
  "cod_advance_delivery_charge",
  "cod_max_open_per_phone",
  "cod_new_customer_cap",
  "cod_otp_enabled",
  "cod_protection_enabled",
  "cod_risk_threshold",
  "cod_risky_mode",
  "digital_cod_enabled",
  "customer_email_confirmed_enabled",
  "customer_email_received_enabled",
  "invoice_business_address",
  "invoice_business_name",
  "invoice_business_phone",
  "invoice_footer_note",
  "invoice_ntn",
  "invoice_title",
  "shipping_restrict_to_zones",
  "wa_confirm_template",
  "wa_dispatch_template",
  "theme_preset",
  "theme_brand_hex",
  "theme_dark_mode",
] as const;

export type InternalSiteContentKey = (typeof INTERNAL_SITE_CONTENT_KEYS)[number];

const INTERNAL_SET = new Set<string>(INTERNAL_SITE_CONTENT_KEYS);

export function isInternalSiteContentKey(key: string): boolean {
  if (INTERNAL_SET.has(key)) return true;
  // CMS-SEO-P2: seo_page_* / seo_category_* are internal (storefront reads server-side only).
  if (key.startsWith("seo_page_") || key.startsWith("seo_category_")) return true;
  return false;
}

/** Drop internal keys from a flat content map when the caller is not staff. */
export function filterSiteContentForPublic(
  content: Record<string, string>,
  opts: { isStaff: boolean }
): Record<string, string> {
  if (opts.isStaff) return content;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(content)) {
    if (!isInternalSiteContentKey(k)) out[k] = v;
  }
  return out;
}
