/**
 * CMS-SEO-P2 — page & category SEO overrides stored as site_content JSON.
 * Absent / empty / invalid → "not set" (today's storefront output unchanged).
 * Pure module (no DB import) so admin client components can share validators/parsers.
 * Server reads use getSiteContentMap() + overrideFromContentMap / overridesFromContentMap.
 */
import type { Metadata } from "next";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const SEO_PAGE_IDS = [
  "home",
  "about",
  "contact",
  "faq",
  "products",
  "blog",
  "terms",
  "privacy",
  "refund",
  "shipping",
] as const;

export type SeoPageId = (typeof SEO_PAGE_IDS)[number];

export type SeoOverride = {
  title?: string;
  description?: string;
  focus?: string;
  og_image?: string;
  noindex?: boolean;
};

export type SeoValidateResult =
  | { ok: true; value: string }
  | { ok: false; error: string };

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const HTML_MARK = /[<>]/;

/** Static path for each page id (sitemap + admin). */
export const SEO_PAGE_PATH: Record<SeoPageId, string> = {
  home: "/",
  about: "/about",
  contact: "/contact",
  faq: "/faq",
  products: "/products",
  blog: "/blog",
  terms: "/terms",
  privacy: "/privacy-policy",
  refund: "/refund-policy",
  shipping: "/shipping-policy",
};

export const SEO_PAGE_LABEL: Record<SeoPageId, string> = {
  home: "Home",
  about: "About",
  contact: "Contact",
  faq: "FAQ",
  products: "Products",
  blog: "Blog",
  terms: "Terms & Conditions",
  privacy: "Privacy Policy",
  refund: "Refund Policy",
  shipping: "Shipping Policy",
};

/** Default name-part (before separator) for em-dash pages. */
export const SEO_PAGE_DEFAULT_NAME: Record<Exclude<SeoPageId, "home">, string> = {
  about: "About Us",
  contact: "Contact Us",
  faq: "FAQ",
  products: "Products",
  blog: "Blog",
  terms: "Terms & Conditions",
  privacy: "Privacy Policy",
  refund: "Refund Policy",
  shipping: "Shipping Policy",
};

export function seoPageKey(id: SeoPageId): string {
  return `seo_page_${id}`;
}

export function seoCategoryKey(categoryId: number | string): string {
  return `seo_category_${Number(categoryId)}`;
}

export function isSeoContentKey(key: string): boolean {
  const k = String(key || "").trim();
  return k.startsWith("seo_page_") || k.startsWith("seo_category_");
}

export function parseSeoPageIdFromKey(key: string): SeoPageId | null {
  const k = String(key || "").trim();
  if (!k.startsWith("seo_page_")) return null;
  const id = k.slice("seo_page_".length) as SeoPageId;
  return (SEO_PAGE_IDS as readonly string[]).includes(id) ? id : null;
}

export function parseSeoCategoryIdFromKey(key: string): number | null {
  const k = String(key || "").trim();
  if (!k.startsWith("seo_category_")) return null;
  const raw = k.slice("seo_category_".length);
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function isPlainText(value: unknown, min: number, max: number): value is string {
  if (typeof value !== "string") return false;
  if (value.length < min || value.length > max) return false;
  if (CONTROL_CHARS.test(value) || HTML_MARK.test(value)) return false;
  return true;
}

function isAllowedOgImage(value: string): boolean {
  if (value.length < 1 || value.length > 500) return false;
  if (CONTROL_CHARS.test(value) || HTML_MARK.test(value)) return false;
  if (value.startsWith("/")) {
    if (value.startsWith("//")) return false;
    if (value.includes("..")) return false;
    return true;
  }
  try {
    const u = new URL(value);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    return host === "res.cloudinary.com" || host === "sandy.com.pk" || host === "www.sandy.com.pk";
  } catch {
    return false;
  }
}

export function absoluteOgImageUrl(src: string): string {
  const s = String(src || "").trim();
  if (!s) return s;
  if (s.startsWith("/")) return `${SITE_URL}${s}`;
  return s;
}

/** True when every present field is empty / absent — treat as not set. */
function isEffectivelyEmpty(obj: Record<string, unknown>): boolean {
  const keys = ["title", "description", "focus", "og_image", "noindex"] as const;
  for (const k of keys) {
    if (!(k in obj)) continue;
    const v = obj[k];
    if (k === "noindex") {
      if (v === true) return false;
      continue;
    }
    if (typeof v === "string" && v.trim() !== "") return false;
    if (v != null && typeof v !== "string" && typeof v !== "boolean") return false;
  }
  return true;
}

/**
 * Parse stored JSON. Returns null for absent / empty / invalid / all-empty ("not set").
 * Never throws.
 */
export function parseSeoOverride(raw: unknown): SeoOverride | null {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!s) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(s);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const obj = parsed as Record<string, unknown>;
  if (isEffectivelyEmpty(obj)) return null;

  const out: SeoOverride = {};
  if (typeof obj.title === "string" && obj.title.trim()) out.title = obj.title;
  if (typeof obj.description === "string" && obj.description.trim()) out.description = obj.description;
  if (typeof obj.focus === "string" && obj.focus.trim()) out.focus = obj.focus;
  if (typeof obj.og_image === "string" && obj.og_image.trim()) out.og_image = obj.og_image;
  if (obj.noindex === true) out.noindex = true;
  if (!out.title && !out.description && !out.focus && !out.og_image && !out.noindex) return null;
  return out;
}

/**
 * Server-side write validator for seo_page_* / seo_category_* keys.
 * Returns canonical JSON string to store, or an error message.
 */
export function validateSeoOverrideSetting(key: string, value: unknown): SeoValidateResult {
  const k = String(key || "").trim();
  const pageId = parseSeoPageIdFromKey(k);
  const catId = parseSeoCategoryIdFromKey(k);
  if (!pageId && catId == null) {
    return { ok: false, error: "Unknown SEO content key" };
  }

  if (value == null) {
    return { ok: true, value: "" };
  }
  if (typeof value === "string" && value.trim() === "") {
    return { ok: true, value: "" };
  }

  let parsed: unknown = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return { ok: false, error: "SEO override must be valid JSON" };
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "SEO override must be a JSON object" };
  }

  const obj = parsed as Record<string, unknown>;
  const allowed = new Set(["title", "description", "focus", "og_image", "noindex"]);
  for (const field of Object.keys(obj)) {
    if (!allowed.has(field)) {
      return { ok: false, error: `Unknown SEO field: ${field}` };
    }
  }

  const out: SeoOverride = {};

  if ("title" in obj && obj.title != null && String(obj.title) !== "") {
    if (pageId === "home") {
      return {
        ok: false,
        error: "Home title is edited via home_meta_title — seo_page_home may only store og_image and focus",
      };
    }
    if (!isPlainText(obj.title, 1, 70)) {
      return {
        ok: false,
        error: "SEO title must be plain text, 1–70 characters (no HTML or control characters)",
      };
    }
    out.title = obj.title;
  }

  if ("description" in obj && obj.description != null && String(obj.description) !== "") {
    if (pageId === "home") {
      return {
        ok: false,
        error:
          "Home description is edited via home_meta_description — seo_page_home may only store og_image and focus",
      };
    }
    if (!isPlainText(obj.description, 1, 200)) {
      return {
        ok: false,
        error: "SEO description must be plain text, 1–200 characters (no HTML or control characters)",
      };
    }
    out.description = obj.description;
  }

  if ("focus" in obj && obj.focus != null && String(obj.focus) !== "") {
    if (typeof obj.focus !== "string" || obj.focus.length > 60 || CONTROL_CHARS.test(obj.focus) || HTML_MARK.test(obj.focus)) {
      return {
        ok: false,
        error: "Focus keyphrase must be plain text up to 60 characters (no HTML or control characters)",
      };
    }
    out.focus = obj.focus;
  }

  if ("og_image" in obj && obj.og_image != null && String(obj.og_image) !== "") {
    if (typeof obj.og_image !== "string" || !isAllowedOgImage(obj.og_image)) {
      return {
        ok: false,
        error:
          "Social image must be an https URL on res.cloudinary.com or sandy.com.pk (≤500 chars), or an internal path starting with /",
      };
    }
    out.og_image = obj.og_image;
  }

  if ("noindex" in obj && obj.noindex != null && obj.noindex !== false) {
    if (obj.noindex !== true) {
      return { ok: false, error: "noindex must be a boolean" };
    }
    if (pageId === "home") {
      return { ok: false, error: "Home page cannot be hidden from search engines" };
    }
    out.noindex = true;
  }

  if (!out.title && !out.description && !out.focus && !out.og_image && !out.noindex) {
    return { ok: true, value: "" };
  }

  return { ok: true, value: JSON.stringify(out) };
}

export function isSeoContentKeyName(key: unknown): boolean {
  return isSeoContentKey(String(key ?? ""));
}

/** Read one override from a site_content map (from getSiteContentMap). */
export function overrideFromContentMap(
  map: Record<string, string>,
  key: string
): SeoOverride | null {
  return parseSeoOverride(map[key]);
}

/** All seo_page_* / seo_category_* overrides from a site_content map (sitemap). */
export function overridesFromContentMap(
  map: Record<string, string>
): Map<string, SeoOverride> {
  const out = new Map<string, SeoOverride>();
  for (const [key, value] of Object.entries(map)) {
    if (!isSeoContentKey(key)) continue;
    const ov = parseSeoOverride(value);
    if (ov) out.set(key, ov);
  }
  return out;
}

export function pageTitleWithOverride(
  pageId: Exclude<SeoPageId, "home">,
  overrideTitle: string | undefined
): string {
  const name = overrideTitle?.trim() || SEO_PAGE_DEFAULT_NAME[pageId];
  return `${name} — ${SITE_NAME}`;
}

export function categoryTitleWithOverride(
  categoryName: string,
  overrideTitle: string | undefined
): string {
  const name = overrideTitle?.trim() || categoryName;
  return `${name} | ${SITE_NAME}`;
}

/** Byte-stable default metadata objects (no override). */
export function defaultAboutMetadata(): Metadata {
  return {
    title: `About Us — ${SITE_NAME}`,
    description:
      "S&Y is a Pakistani online store based in Lahore. Quality products, honest prices, and delivery you can rely on.",
    alternates: { canonical: `${SITE_URL}/about` },
    openGraph: {
      title: `About Us — ${SITE_NAME}`,
      description:
        "A Pakistani online store for accessories, gadgets and everyday products.",
      url: `${SITE_URL}/about`,
      siteName: SITE_NAME,
      type: "website",
    },
  };
}

export function defaultContactMetadata(): Metadata {
  return {
    title: `Contact Us — ${SITE_NAME}`,
    description:
      "Get in touch with S&Y. WhatsApp support, email, and contact form available. We reply within 24 hours.",
    alternates: { canonical: `${SITE_URL}/contact` },
    openGraph: {
      title: `Contact ${SITE_NAME}`,
      description: "WhatsApp, email and form support available.",
      url: `${SITE_URL}/contact`,
      siteName: SITE_NAME,
      type: "website",
    },
  };
}

export function defaultFaqMetadata(): Metadata {
  return {
    title: `FAQ — ${SITE_NAME}`,
    description:
      "Find answers to common questions about ordering, delivery, payments and returns at S&Y.",
    alternates: { canonical: `${SITE_URL}/faq` },
    openGraph: {
      title: `FAQ — ${SITE_NAME}`,
      description: "Answers to common questions about ordering and delivery.",
      url: `${SITE_URL}/faq`,
      siteName: SITE_NAME,
      type: "website",
    },
  };
}

export function defaultProductsMetadata(): Metadata {
  return {
    title: `Products — ${SITE_NAME}`,
    description:
      "Browse accessories, gadgets and everyday products at S&Y. Quality items delivered across Pakistan.",
    alternates: { canonical: `${SITE_URL}/products` },
    openGraph: {
      title: `Products — ${SITE_NAME}`,
      description:
        "Browse accessories, gadgets and everyday products at S&Y. Quality items delivered across Pakistan.",
      url: `${SITE_URL}/products`,
      siteName: SITE_NAME,
      type: "website",
    },
  };
}

export function defaultBlogMetadata(): Metadata {
  return {
    title: `Blog — ${SITE_NAME}`,
    description: "Guides, tips and news from S&Y — your Pakistani online store.",
    alternates: { canonical: `${SITE_URL}/blog` },
    openGraph: {
      title: `Blog — ${SITE_NAME}`,
      description: "Guides, tips and news from S&Y — your Pakistani online store.",
      url: `${SITE_URL}/blog`,
      siteName: SITE_NAME,
      type: "website",
    },
  };
}

export function defaultTermsMetadata(): Metadata {
  return {
    title: `Terms & Conditions — ${SITE_NAME}`,
    description: `Read the Terms & Conditions for ${SITE_NAME}. Covers orders, payments, refunds, and your rights as a customer in Pakistan.`,
    robots: { index: true, follow: true },
    alternates: { canonical: `${SITE_URL}/terms` },
    openGraph: {
      title: `Terms & Conditions — ${SITE_NAME}`,
      url: `${SITE_URL}/terms`,
      siteName: SITE_NAME,
      type: "website",
    },
  };
}

export function defaultPrivacyMetadata(): Metadata {
  return {
    title: `Privacy Policy — ${SITE_NAME}`,
    description: `${SITE_NAME} Privacy Policy. Learn how we collect, use, and protect your personal data.`,
    robots: { index: true, follow: true },
    alternates: { canonical: `${SITE_URL}/privacy-policy` },
    openGraph: {
      title: `Privacy Policy — ${SITE_NAME}`,
      url: `${SITE_URL}/privacy-policy`,
      siteName: SITE_NAME,
      type: "website",
    },
  };
}

export function defaultRefundMetadata(): Metadata {
  return {
    title: `Refund Policy — ${SITE_NAME}`,
    description: `${SITE_NAME} Refund & Return Policy. Full details on how to request a refund.`,
    robots: { index: true, follow: true },
    alternates: { canonical: `${SITE_URL}/refund-policy` },
    openGraph: {
      title: `Refund Policy — ${SITE_NAME}`,
      url: `${SITE_URL}/refund-policy`,
      siteName: SITE_NAME,
      type: "website",
    },
  };
}

export function defaultShippingMetadata(): Metadata {
  return {
    title: `Shipping Policy — ${SITE_NAME}`,
    description: `${SITE_NAME} Shipping & Delivery Policy: delivery across Pakistan, delivery charges, delivery times, order tracking and Cash on Delivery.`,
    robots: { index: true, follow: true },
    alternates: { canonical: `${SITE_URL}/shipping-policy` },
    openGraph: {
      title: `Shipping Policy — ${SITE_NAME}`,
      url: `${SITE_URL}/shipping-policy`,
      siteName: SITE_NAME,
      type: "website",
    },
  };
}

export function defaultPageMetadata(pageId: Exclude<SeoPageId, "home">): Metadata {
  switch (pageId) {
    case "about":
      return defaultAboutMetadata();
    case "contact":
      return defaultContactMetadata();
    case "faq":
      return defaultFaqMetadata();
    case "products":
      return defaultProductsMetadata();
    case "blog":
      return defaultBlogMetadata();
    case "terms":
      return defaultTermsMetadata();
    case "privacy":
      return defaultPrivacyMetadata();
    case "refund":
      return defaultRefundMetadata();
    case "shipping":
      return defaultShippingMetadata();
  }
}

function withOgImage(meta: Metadata, ogImage: string | undefined): Metadata {
  if (!ogImage) return meta;
  const url = absoluteOgImageUrl(ogImage);
  const og = { ...(meta.openGraph || {}), images: [{ url }] };
  const tw = {
    ...(typeof meta.twitter === "object" && meta.twitter ? meta.twitter : {}),
    images: [url],
  };
  return { ...meta, openGraph: og, twitter: tw };
}

/**
 * Apply override onto a page's default metadata.
 * When override is null → returns default object unchanged (same reference path via clone of defaults).
 */
export function applyPageSeoOverride(
  pageId: Exclude<SeoPageId, "home">,
  override: SeoOverride | null
): Metadata {
  const base = defaultPageMetadata(pageId);
  if (!override) return base;

  const meta: Metadata = { ...base, openGraph: { ...(base.openGraph || {}) } };
  const fullTitle = pageTitleWithOverride(pageId, override.title);

  if (override.title) {
    meta.title = fullTitle;
    meta.openGraph = { ...meta.openGraph, title: fullTitle };
    meta.twitter = {
      ...(typeof meta.twitter === "object" && meta.twitter ? meta.twitter : {}),
      title: fullTitle,
    };
  }

  if (override.description) {
    meta.description = override.description;
    meta.openGraph = { ...meta.openGraph, description: override.description };
    meta.twitter = {
      ...(typeof meta.twitter === "object" && meta.twitter ? meta.twitter : {}),
      description: override.description,
    };
  }

  if (override.noindex) {
    meta.robots = { index: false, follow: true };
  }

  return withOgImage(meta, override.og_image);
}

export function applyCategorySeoOverride(
  category: { name: string; slug: string; description?: string | null },
  override: SeoOverride | null
): Metadata {
  const title = categoryTitleWithOverride(category.name, override?.title);
  const description =
    override?.description?.trim() ||
    (category.description || "").trim() ||
    `Shop ${category.name} at ${SITE_NAME}. Quality products delivered across Pakistan.`;
  const url = `${SITE_URL}/category/${category.slug}`;

  let meta: Metadata = {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: SITE_NAME,
      type: "website",
    },
  };

  if (override?.noindex) {
    meta = { ...meta, robots: { index: false, follow: true } };
  }
  if (override?.og_image) {
    meta = withOgImage(meta, override.og_image);
  }
  return meta;
}

/** Apply home og_image (and leave title/description to home_meta_*). */
export function applyHomeOgImage(
  meta: Metadata,
  override: SeoOverride | null
): Metadata {
  if (!override?.og_image) return meta;
  return withOgImage(meta, override.og_image);
}

export function staticPathForPageId(pageId: SeoPageId): string {
  return SEO_PAGE_PATH[pageId];
}
