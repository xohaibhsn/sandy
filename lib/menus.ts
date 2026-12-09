/**
 * Header / footer menu JSON for CMS-SEO-P6 (Menus editor).
 * Stored in site_content keys menu_header_json / menu_footer_json.
 * Empty or invalid → storefront keeps today's hard-coded JSX branch.
 */

export const MENU_HEADER_KEY = "menu_header_json";
export const MENU_FOOTER_KEY = "menu_footer_json";

export const MENU_CONTENT_KEYS = [MENU_HEADER_KEY, MENU_FOOTER_KEY] as const;

export type MenuKind = "link" | "categories";

export type MenuItem = {
  label: string;
  href: string;
  newTab: boolean;
  kind: MenuKind;
};

export type MenuScope = "header" | "footer";

/** Today's header links (fallback labels; storefront default branch still uses cmsText). */
export const DEFAULT_HEADER_MENU: MenuItem[] = [
  { label: "Home", href: "/", newTab: false, kind: "link" },
  { label: "Products", href: "/products", newTab: false, kind: "link" },
  { label: "Categories", href: "", newTab: false, kind: "categories" },
  { label: "Track Order", href: "/order-tracking", newTab: false, kind: "link" },
  { label: "Blog", href: "/blog", newTab: false, kind: "link" },
  { label: "Contact", href: "/contact", newTab: false, kind: "link" },
];

/** Today's footer legal / FAQ links. */
export const DEFAULT_FOOTER_MENU: MenuItem[] = [
  { label: "Privacy Policy", href: "/privacy-policy", newTab: false, kind: "link" },
  { label: "Terms & Conditions", href: "/terms", newTab: false, kind: "link" },
  { label: "Refund Policy", href: "/refund-policy", newTab: false, kind: "link" },
  { label: "Shipping Policy", href: "/shipping-policy", newTab: false, kind: "link" },
  { label: "FAQ", href: "/faq", newTab: false, kind: "link" },
];

const HEADER_MAX = 12;
const FOOTER_MAX = 20;
const LABEL_MAX = 40;

const INTERNAL_HREF_RE = /^\/[a-z0-9\-/]*$/;

export function isMenuContentKey(key: unknown): boolean {
  const k = String(key ?? "").trim();
  return k === MENU_HEADER_KEY || k === MENU_FOOTER_KEY;
}

function hasControlChars(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 32 || c === 127) return true;
  }
  return false;
}

function hasHtmlMeta(s: string): boolean {
  return /[<>]/.test(s) || /<\/?[a-z]/i.test(s);
}

export function isSafeInternalPath(href: string): boolean {
  if (typeof href !== "string") return false;
  if (!INTERNAL_HREF_RE.test(href)) return false;
  if (href.includes("//") || href.includes("..")) return false;
  if (href.includes("?") || href.includes("#")) return false;
  return true;
}

export function isSafeHttpsUrl(href: string): boolean {
  if (typeof href !== "string") return false;
  const t = href.trim();
  if (!/^https:\/\//i.test(t)) return false;
  if (/^(javascript|data|vbscript):/i.test(t)) return false;
  try {
    const u = new URL(t);
    if (u.protocol !== "https:") return false;
    return true;
  } catch {
    return false;
  }
}

function normalizeItem(raw: unknown): { ok: true; item: MenuItem } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Each menu item must be an object." };
  }
  const o = raw as Record<string, unknown>;
  const kindRaw = o.kind == null ? "link" : String(o.kind);
  if (kindRaw !== "link" && kindRaw !== "categories") {
    return { ok: false, error: 'Menu item kind must be "link" or "categories".' };
  }
  const kind = kindRaw as MenuKind;

  const label = o.label == null ? "" : String(o.label).trim();
  if (!label || label.length < 1 || label.length > LABEL_MAX) {
    return { ok: false, error: `Menu label must be 1–${LABEL_MAX} characters.` };
  }
  if (hasControlChars(label) || hasHtmlMeta(label)) {
    return { ok: false, error: "Menu label must be plain text (no HTML or control characters)." };
  }

  const newTab = o.newTab === true || o.newTab === "true" || o.newTab === 1 || o.newTab === "1";

  if (kind === "categories") {
    if (newTab) {
      return { ok: false, error: "Categories dropdown cannot use newTab." };
    }
    return {
      ok: true,
      item: { label, href: "", newTab: false, kind: "categories" },
    };
  }

  const href = o.href == null ? "" : String(o.href).trim();
  if (!href) {
    return { ok: false, error: "Menu link href is required." };
  }
  if (/^(javascript|data|vbscript):/i.test(href) || /^http:\/\//i.test(href)) {
    return {
      ok: false,
      error: "Menu href must be an internal path or https:// URL (http/javascript/data rejected).",
    };
  }

  const internal = isSafeInternalPath(href);
  const external = isSafeHttpsUrl(href);
  if (!internal && !external) {
    return {
      ok: false,
      error:
        "Menu href must match /^\\/[a-z0-9\\-/]*$/ (no //, .., query, hash) or be an https:// URL.",
    };
  }
  if (newTab && !external) {
    return { ok: false, error: "newTab is only allowed for https:// links." };
  }

  return {
    ok: true,
    item: { label, href, newTab: external ? newTab : false, kind: "link" },
  };
}

/**
 * Write-time validator. Empty string clears the custom menu (store default branch).
 * Returns canonical JSON string on success.
 */
export function validateMenuSetting(
  key: string,
  value: unknown
): { ok: true; value: string } | { ok: false; error: string } {
  const k = String(key ?? "").trim();
  if (!isMenuContentKey(k)) {
    return { ok: false, error: "Not a menu content key." };
  }
  const scope: MenuScope = k === MENU_HEADER_KEY ? "header" : "footer";
  const max = scope === "header" ? HEADER_MAX : FOOTER_MAX;

  if (value == null) {
    return { ok: true, value: "" };
  }

  let parsed: unknown = value;
  if (typeof value === "string") {
    const raw = value.trim();
    if (!raw) return { ok: true, value: "" };
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { ok: false, error: "Menu JSON must be a valid JSON array." };
    }
  }

  if (!Array.isArray(parsed)) {
    return { ok: false, error: "Menu must be a JSON array." };
  }
  if (parsed.length > max) {
    return {
      ok: false,
      error: `${scope} menu may have at most ${max} items (got ${parsed.length}).`,
    };
  }

  const items: MenuItem[] = [];
  let categoriesCount = 0;
  for (let i = 0; i < parsed.length; i++) {
    const norm = normalizeItem(parsed[i]);
    if (!norm.ok) {
      return { ok: false, error: `Item ${i + 1}: ${norm.error}` };
    }
    if (norm.item.kind === "categories") {
      categoriesCount += 1;
      if (scope === "footer") {
        return { ok: false, error: "Footer menu cannot include a Categories dropdown item." };
      }
      if (categoriesCount > 1) {
        return { ok: false, error: "Header menu may include at most one Categories dropdown item." };
      }
    }
    items.push(norm.item);
  }

  return { ok: true, value: JSON.stringify(items) };
}

/**
 * Read-time parse. Returns null when empty/invalid so the storefront uses the default JSX branch.
 */
export function parseMenuJson(
  raw: unknown,
  scope: MenuScope
): MenuItem[] | null {
  const key = scope === "header" ? MENU_HEADER_KEY : MENU_FOOTER_KEY;
  if (raw == null) return null;
  const str = typeof raw === "string" ? raw : String(raw);
  if (!str.trim()) return null;
  const result = validateMenuSetting(key, str);
  if (!result.ok || !result.value) return null;
  try {
    const arr = JSON.parse(result.value) as MenuItem[];
    return Array.isArray(arr) && arr.length > 0 ? arr : null;
  } catch {
    return null;
  }
}

export function defaultMenuFor(scope: MenuScope): MenuItem[] {
  return scope === "header"
    ? DEFAULT_HEADER_MENU.map((i) => ({ ...i }))
    : DEFAULT_FOOTER_MENU.map((i) => ({ ...i }));
}
