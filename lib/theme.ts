/**
 * THEME-02 / THEME-03 — brand presets + optional dark mode (auto).
 * Pure functions only; CSS is emitted from validated values (never raw CMS text).
 */

export type ThemePreset = "purple" | "green" | "navy" | "custom";

export type BrandTokens = {
  brand: string;
  brandDark: string;
  brand50: string;
  brand100: string;
  /** Comma-space separated RGB channels, e.g. "91, 33, 182" */
  brandRgb: string;
};

export type BuildBrandTokensResult = {
  tokens: BrandTokens | null;
  error?: string;
};

/** Exact preset table (D84). Purple is the CSS :root default — emit nothing for it. */
export const THEME_PRESETS: Readonly<
  Record<"purple" | "green" | "navy", BrandTokens>
> = {
  purple: {
    brand: "#5B21B6",
    brandDark: "#4C1D95",
    brand50: "#F5F3FF",
    brand100: "#EDE9FE",
    brandRgb: "91, 33, 182",
  },
  green: {
    brand: "#15803D",
    brandDark: "#166534",
    brand50: "#F0FDF4",
    brand100: "#DCFCE7",
    brandRgb: "21, 128, 61",
  },
  navy: {
    brand: "#1E3A8A",
    brandDark: "#172554",
    brand50: "#EFF6FF",
    brand100: "#DBEAFE",
    brandRgb: "30, 58, 138",
  },
};

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const ALLOWED_PRESETS = new Set<string>(["purple", "green", "navy", "custom"]);

export const THEME_CONTENT_KEYS = [
  "theme_preset",
  "theme_brand_hex",
  "theme_dark_mode",
] as const;
export type ThemeContentKey = (typeof THEME_CONTENT_KEYS)[number];

export type DarkModeSetting = "off" | "auto";

export function isThemeContentKey(key: unknown): key is ThemeContentKey {
  return THEME_CONTENT_KEYS.includes(String(key ?? "").trim() as ThemeContentKey);
}

/** Empty / unknown → off (DEFAULT). Only "auto" enables dark mode. */
export function isValidDarkMode(value: unknown): value is DarkModeSetting {
  const v = String(value ?? "")
    .trim()
    .toLowerCase();
  return v === "off" || v === "auto" || v === "";
}

export function normalizeDarkMode(value: unknown): DarkModeSetting {
  const v = String(value ?? "")
    .trim()
    .toLowerCase();
  return v === "auto" ? "auto" : "off";
}

/** Visitor preference cookie — light|dark only. */
export const COLOR_SCHEME_COOKIE = "sandy_color_scheme";
export type ColorSchemePreference = "light" | "dark";

export function parseColorSchemeCookie(raw: unknown): ColorSchemePreference | null {
  const v = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (v === "light" || v === "dark") return v;
  return null;
}

export function isValidHex(value: unknown): value is string {
  return typeof value === "string" && HEX_RE.test(value);
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  if (!isValidHex(hex)) return null;
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const h = (n: number) => clamp(n).toString(16).padStart(2, "0").toUpperCase();
  return `#${h(r)}${h(g)}${h(b)}`;
}

/**
 * Mix `pct` percent of `target` into `hex` (0–100). Rounded channels.
 * e.g. mix(brand, #000000, 20) → brand-dark; mix(brand, #FFFFFF, 95) → brand-50.
 */
export function mix(hex: string, target: string, pct: number): string {
  const a = hexToRgb(hex);
  const b = hexToRgb(target);
  if (!a || !b) return hex;
  const t = Math.max(0, Math.min(100, pct)) / 100;
  return toHex(
    a.r * (1 - t) + b.r * t,
    a.g * (1 - t) + b.g * t,
    a.b * (1 - t) + b.b * t
  );
}

function channelLuminance(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** WCAG relative luminance for a #RRGGBB colour. */
export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  return (
    0.2126 * channelLuminance(rgb.r) +
    0.7152 * channelLuminance(rgb.g) +
    0.0722 * channelLuminance(rgb.b)
  );
}

/** WCAG contrast ratio between two #RRGGBB colours. */
export function contrastRatio(hexA: string, hexB: string): number {
  const L1 = relativeLuminance(hexA);
  const L2 = relativeLuminance(hexB);
  const lighter = Math.max(L1, L2);
  const darker = Math.min(L1, L2);
  return (lighter + 0.05) / (darker + 0.05);
}

const WHITE = "#FFFFFF";
const BLACK = "#000000";
const MIN_CONTRAST = 4.5;

function tokensFromCustom(customHex: string): BuildBrandTokensResult {
  if (!isValidHex(customHex)) {
    return {
      tokens: null,
      error: "Custom brand colour must be a hex value like #0E7490.",
    };
  }
  const ratio = contrastRatio(WHITE, customHex);
  if (ratio < MIN_CONTRAST) {
    return {
      tokens: null,
      error: `White text on this brand colour fails contrast (${ratio.toFixed(1)}:1; need ≥ 4.5:1).`,
    };
  }
  const rgb = hexToRgb(customHex)!;
  return {
    tokens: {
      brand: customHex.toUpperCase(),
      brandDark: mix(customHex, BLACK, 20),
      brand50: mix(customHex, WHITE, 95),
      brand100: mix(customHex, WHITE, 88),
      brandRgb: `${rgb.r}, ${rgb.g}, ${rgb.b}`,
    },
  };
}

/**
 * Build brand tokens for a preset / custom hex.
 * Returns tokens:null for purple, empty, or invalid (emit nothing — HTML stays default).
 */
export function buildBrandTokens(
  preset: string | null | undefined,
  customHex?: string | null
): BuildBrandTokensResult {
  const p = String(preset ?? "")
    .trim()
    .toLowerCase();
  if (!p || p === "purple") {
    return { tokens: null };
  }
  if (p === "green" || p === "navy") {
    return { tokens: { ...THEME_PRESETS[p] } };
  }
  if (p === "custom") {
    return tokensFromCustom(String(customHex ?? "").trim());
  }
  return { tokens: null, error: 'theme_preset must be "purple", "green", "navy", or "custom".' };
}

/**
 * Exact `:root{…}` override string from already-validated tokens.
 * Only the five brand family vars; values come from THEME_PRESETS or strict hex maths.
 */
export function themeCss(tokens: BrandTokens): string {
  return (
    `:root{` +
    `--brand:${tokens.brand};` +
    `--brand-dark:${tokens.brandDark};` +
    `--brand-50:${tokens.brand50};` +
    `--brand-100:${tokens.brand100};` +
    `--brand-rgb:${tokens.brandRgb};` +
    `}`
  );
}

/** Write-time validation for theme_preset / theme_brand_hex (site-content POST). */
export function validateThemeSetting(
  key: string,
  value: unknown
): { ok: true; value: string } | { ok: false; error: string } {
  const k = String(key ?? "").trim();
  const raw = value == null ? "" : String(value).trim();

  if (k === "theme_preset") {
    const p = raw.toLowerCase();
    if (!p || p === "purple") return { ok: true, value: p || "purple" };
    if (!ALLOWED_PRESETS.has(p)) {
      return {
        ok: false,
        error: 'theme_preset must be "purple", "green", "navy", or "custom".',
      };
    }
    return { ok: true, value: p };
  }

  if (k === "theme_brand_hex") {
    if (!raw) return { ok: true, value: "" };
    if (!isValidHex(raw)) {
      return {
        ok: false,
        error: "theme_brand_hex must match #RRGGBB (six hex digits).",
      };
    }
    const ratio = contrastRatio(WHITE, raw);
    if (ratio < MIN_CONTRAST) {
      return {
        ok: false,
        error: `White text on this brand colour fails contrast (${ratio.toFixed(1)}:1; need ≥ 4.5:1).`,
      };
    }
    return { ok: true, value: raw.toUpperCase() };
  }

  if (k === "theme_dark_mode") {
    const v = raw.toLowerCase();
    if (!v || v === "off") return { ok: true, value: "off" };
    if (v === "auto") return { ok: true, value: "auto" };
    return {
      ok: false,
      error: 'theme_dark_mode must be "off" or "auto".',
    };
  }

  return { ok: false, error: "Unknown theme key." };
}

/**
 * Batch gate: custom preset requires a valid contrasting hex in the same write
 * (or reject if hex missing / invalid).
 */
export function assertThemeBatchValid(
  rows: ReadonlyArray<{ contentKey: string; safeValue: string }>
): { ok: true } | { ok: false; error: string } {
  const preset = rows.find((r) => r.contentKey === "theme_preset")?.safeValue ?? "";
  if (preset !== "custom") return { ok: true };
  const hex = rows.find((r) => r.contentKey === "theme_brand_hex")?.safeValue ?? "";
  const built = buildBrandTokens("custom", hex);
  if (!built.tokens) {
    return {
      ok: false,
      error: built.error || "Custom theme requires a valid brand hex with contrast ≥ 4.5:1.",
    };
  }
  return { ok: true };
}

/* ── THEME-03 dark mode ─────────────────────────────────────────── */

export const DARK_NEUTRALS = {
  bg: "#0B0B10",
  surface: "#15151C",
  raised: "#1E1E27",
  ink: "#F4F4F5",
  muted: "#A1A1AA",
  line: "#2A2A35",
} as const;

export type DarkTokens = {
  bg: string;
  surface: string;
  raised: string;
  ink: string;
  muted: string;
  line: string;
  brand: string;
  brandDark: string;
  brandInk: string;
  brand50: string;
  brand100: string;
  brandRgb: string;
  success: string;
  danger: string;
  wa: string;
};

/**
 * Lighten brand toward white in 5% steps until contrast vs bg ≥ 4.5
 * (and vs surface when provided — brand-ink/surface pair).
 */
export function brandInkForDark(
  brandHex: string,
  bgHex: string,
  surfaceHex: string = DARK_NEUTRALS.surface
): string {
  if (!isValidHex(brandHex) || !isValidHex(bgHex)) return DARK_NEUTRALS.ink;
  const surfaces = [bgHex, surfaceHex].filter(isValidHex);
  const ok = (c: string) => surfaces.every((s) => contrastRatio(c, s) >= MIN_CONTRAST);
  if (ok(brandHex)) return brandHex.toUpperCase();
  for (let pct = 5; pct <= 100; pct += 5) {
    const candidate = mix(brandHex, WHITE, pct);
    if (ok(candidate)) return candidate;
  }
  return WHITE;
}

function ensureTextOnBg(hex: string, bg: string): string {
  if (contrastRatio(hex, bg) >= MIN_CONTRAST) return hex.toUpperCase();
  return brandInkForDark(hex, bg);
}

/**
 * Build full dark token map from brand tokens (or purple default when null).
 */
export function buildDarkTokens(brandTokens: BrandTokens | null | undefined): DarkTokens {
  const brand = brandTokens ?? THEME_PRESETS.purple;
  const bg = DARK_NEUTRALS.bg;
  const surface = DARK_NEUTRALS.surface;
  const brandInk = brandInkForDark(brand.brand, bg);
  // Tint surfaces: keep dark enough that brand-ink/ink contrast ≥ 4.5 (DM-B2).
  let brand50 = mix(brand.brand, bg, 85);
  let brand100 = mix(brand.brand, bg, 75);
  for (let pct = 85; pct <= 100; pct += 5) {
    const c = mix(brand.brand, bg, pct);
    if (contrastRatio(brandInk, c) >= MIN_CONTRAST && contrastRatio(DARK_NEUTRALS.ink, c) >= MIN_CONTRAST) {
      brand50 = c;
      break;
    }
  }
  for (let pct = 75; pct <= 100; pct += 5) {
    const c = mix(brand.brand, bg, pct);
    if (contrastRatio(brandInk, c) >= MIN_CONTRAST && contrastRatio(DARK_NEUTRALS.ink, c) >= MIN_CONTRAST) {
      brand100 = c;
      break;
    }
  }
  return {
    bg,
    surface,
    raised: DARK_NEUTRALS.raised,
    ink: DARK_NEUTRALS.ink,
    muted: DARK_NEUTRALS.muted,
    line: DARK_NEUTRALS.line,
    brand: brand.brand,
    brandDark: brand.brandDark,
    brandInk,
    brand50,
    brand100,
    brandRgb: brand.brandRgb,
    success: ensureTextOnBg("#16A34A", bg),
    danger: ensureTextOnBg("#DC2626", bg),
    wa: ensureTextOnBg("#25D366", bg),
  };
}

/** Storefront scope: exclude admin shell so /sidhu stays light. */
const STOREFRONT_SCOPE = 'body:not(:has(.admin-layout))';

function darkDecls(t: DarkTokens): string {
  return (
    `color-scheme:dark;` +
    `--bg:${t.bg};` +
    `--surface-1:${t.surface};` +
    `--surface-2:${t.surface};` +
    `--surface-3:${t.raised};` +
    `--surface-warm:${t.surface};` +
    `--color-gray-bg:${t.surface};` +
    `--ink:${t.ink};` +
    `--color-text:${t.ink};` +
    `--color-black:${t.ink};` +
    `--color-accent:${t.ink};` +
    `--text-2:${t.ink};` +
    `--text-3:${t.muted};` +
    `--text-4:${t.muted};` +
    `--muted:${t.muted};` +
    `--muted-2:${t.muted};` +
    `--muted-3:${t.muted};` +
    `--muted-4:${t.muted};` +
    `--muted-warm:${t.muted};` +
    `--gray-400:${t.muted};` +
    `--color-gray-text:${t.muted};` +
    `--line:${t.line};` +
    `--line-2:${t.line};` +
    `--line-3:${t.line};` +
    `--line-warm:${t.line};` +
    `--color-border:${t.line};` +
    `--brand:${t.brand};` +
    `--brand-dark:${t.brandDark};` +
    `--brand-ink:${t.brandInk};` +
    `--brand-50:${t.brand50};` +
    `--brand-100:${t.brand100};` +
    `--brand-rgb:${t.brandRgb};` +
    `--color-purple:${t.brand};` +
    `--color-purple-dark:${t.brandDark};` +
    `--color-bg:${t.bg};` +
    `--color-white:${t.bg};` +
    `--inverse-bg:${t.surface};` +
    `--inverse-fg:${t.ink};` +
    `--success:${t.success};` +
    `--danger:${t.danger};` +
    `--wa:${t.wa};` +
    // Near-black alias tokens: map by ROLE (panel bg stays dark; text aliases stay light).
    `--c-1a1917:#1A1917;` +
    `--c-1a1a1a:#1A1A1A;` +
    `--c-222222:${t.ink};` +
    `--c-3f3a36:${t.muted};` +
    `--c-374151:${t.muted};` +
    `--c-f9f7ff:${t.surface};` +
    `--c-f8f8f8:${t.surface};` +
    `--c-f3f4f6:${t.surface};` +
    `--c-eeeeee:${t.line};` +
    `--c-dddddd:${t.line};` +
    `--c-bbbbbb:${t.muted};` +
    `--c-777777:${t.muted};` +
    `--c-64748b:${t.muted};` +
    `--on-brand:#FFFFFF;`
  );
}

/** Companion selectors under a given html prefix (no nested prefixing). */
function darkCompanionRules(prefix: string, t: DarkTokens): string {
  // Light-mode "inverted panels" use background:var(--ink) + rgba(white-rgb,…).
  // After ink/bg swap those panels go light; force raised + muted/ink text (!important
  // beats later inline <style> blocks and globals.css !important where needed).
  const p = `${prefix} ${STOREFRONT_SCOPE}`;
  const panels =
    `${p} .site-footer,${p} footer,${p} .home-newsletter-box,${p} .newsletter-box,` +
    `${p} .cta-box,${p} .help-box,${p} .help-card,${p} .featured-card` +
    `{background:${t.raised} !important;color:${t.ink} !important;}`;
  const footerText =
    `${p} .site-footer-logo,${p} .home-newsletter-title,${p} .newsletter-title` +
    `{color:${t.ink} !important;}` +
    `${p} .site-footer-tag,${p} .site-footer-copy,${p} .site-footer-links a,` +
    `${p} .site-footer-social a,${p} .home-newsletter-sub,${p} .newsletter-sub` +
    `{color:${t.muted} !important;}` +
    `${p} .site-footer-links a:hover,${p} .site-footer-social a:hover` +
    `{color:${t.ink} !important;}`;
  const nav =
    `${p} .site-nav{background:${t.surface} !important;border-bottom-color:${t.line} !important;}`;
  // Brand-fill controls that set color:var(--bg) need real white once --bg is dark.
  const brandFillText =
    `${p} .newsletter-btn,${p} .cat-btn.active,${p} .add-btn.added` +
    `{color:#FFFFFF !important;-webkit-text-fill-color:#FFFFFF !important;}`;
  // Inverse-bg CTAs blend into dark surface (#15151C). Brand alone vs surface can be <3:1
  // (WCAG 1.4.11); use brand fill + light border so the control boundary is visible.
  const visibleCtas =
    `${p} .btn-primary,${p} a.btn-primary,${p} .track-btn,${p} .cta-box a.btn-primary` +
    `{background:${t.brand} !important;color:#FFFFFF !important;` +
    `-webkit-text-fill-color:#FFFFFF !important;border:2px solid #FFFFFF !important;}`;
  // Badges on chroma fills: solid dark-enough brand/success + white text (≥4.5).
  const badges =
    `${p} .post-badge,${p} .post-badge.guide,${p} .post-badge.news,${p} .post-badge.tips` +
    `{background:${t.brand} !important;color:#FFFFFF !important;-webkit-text-fill-color:#FFFFFF !important;}` +
    `${p} .post-badge.guide{background:#166534 !important;}` +
    `${p} .post-badge.news{background:#9A3412 !important;}` +
    `${p} .post-badge.tips{background:#1D4ED8 !important;}`;
  // Hero photo overlay: keep light text readable over slides (DM-B4).
  const heroOverlay =
    `${p} .hero-slider-overlay` +
    `{background:linear-gradient(to right,rgba(0,0,0,0.78) 0%,rgba(0,0,0,0.55) 42%,rgba(0,0,0,0.35) 100%) !important;}` +
    `${p} .slider-hero-inner h1,${p} .slider-hero-inner p,${p} .slider-btn-secondary` +
    `{text-shadow:0 2px 12px rgba(0,0,0,0.85) !important;}`;
  // Cart Apply + brand-tint controls (token colours only).
  const tintControls =
    `${p} .cart-coupon-apply` +
    `{background:${t.brand} !important;border-color:${t.brandDark} !important;` +
    `color:#FFFFFF !important;-webkit-text-fill-color:#FFFFFF !important;}` +
    `${p} .cart-coupon-input` +
    `{color:${t.ink} !important;background:${t.surface} !important;border-color:${t.line} !important;}` +
    `${p} .order-summary,${p} .summary-body,${p} .summary-header` +
    `{background:${t.surface} !important;}` +
    `${p} .summary-row span,${p} .summary-row span:last-child` +
    `{color:${t.ink} !important;}` +
    `${p} .summary-row span:first-child{color:${t.muted} !important;}` +
    `${p} .contact-card-featured,${p} .contact-card-featured .contact-card-title,` +
    `${p} .contact-card-featured .contact-card-value` +
    `{color:${t.ink} !important;}` +
    `${p} a.blog-card .card-title,${p} a.blog-card .card-excerpt,${p} a.blog-card` +
    `{color:${t.ink} !important;}`;
  // Mobile hero: denser scrim under copy (DM-B4 @390).
  const heroMobile =
    `@media (max-width:640px){${p} .hero-slider-overlay` +
    `{background:rgba(0,0,0,0.72) !important;}` +
    `${p} .hero-slider-content{background:rgba(0,0,0,0.35) !important;border-radius:8px;}}`;
  return panels + footerText + nav + brandFillText + visibleCtas + badges + heroOverlay + tintControls + heroMobile;
}

function logoBacking(): string {
  return (
    `${STOREFRONT_SCOPE} .site-nav .nav-logo-img{` +
    `background:${DARK_NEUTRALS.raised};` +
    `border-radius:8px;` +
    `padding:4px 8px;` +
    `}`
  );
}

/**
 * Exact CSS string for <style id="sandy-dark">.
 * Validated token values only; @media screen so print stays light.
 * storageMode reserved for evidence / future; cookie mode uses data-theme from server.
 */
export function darkCss(
  tokens: DarkTokens,
  storageMode: "cookie" | "localStorage" = "cookie"
): string {
  if (storageMode !== "cookie" && storageMode !== "localStorage") {
    throw new Error("storageMode must be cookie or localStorage");
  }
  const decls = darkDecls(tokens);
  const autoPrefix = 'html[data-dark="auto"]:not([data-theme="light"])';
  const forcedPrefix = 'html[data-dark="auto"][data-theme="dark"]';
  const logoAuto = `${autoPrefix} ${logoBacking()}`;
  const logoForced = `${forcedPrefix} ${logoBacking()}`;
  const autoDevice =
    `@media screen and (prefers-color-scheme: dark){` +
    `${autoPrefix} ${STOREFRONT_SCOPE}{${decls}}` +
    logoAuto +
    darkCompanionRules(autoPrefix, tokens) +
    `}`;
  const forcedDark =
    `@media screen{` +
    `${forcedPrefix} ${STOREFRONT_SCOPE}{${decls}}` +
    logoForced +
    darkCompanionRules(forcedPrefix, tokens) +
    `}`;
  return autoDevice + forcedDark;
}

/** Contrast pairs that must be ≥ 4.5 in dark (unit-tested). */
export function darkContrastPairs(tokens: DarkTokens): Array<[string, string, string]> {
  return [
    ["ink/bg", tokens.ink, tokens.bg],
    ["ink/surface", tokens.ink, tokens.surface],
    ["muted/bg", tokens.muted, tokens.bg],
    ["muted/surface", tokens.muted, tokens.surface],
    ["brand-ink/bg", tokens.brandInk, tokens.bg],
    ["brand-ink/surface", tokens.brandInk, tokens.surface],
    ["white/brand", WHITE, tokens.brand],
    ["ink/brand-50", tokens.ink, tokens.brand50],
    ["ink/brand-100", tokens.ink, tokens.brand100],
    ["brand-ink/brand-50", tokens.brandInk, tokens.brand50],
    ["brand-ink/brand-100", tokens.brandInk, tokens.brand100],
    // THEME-03b inverse panel pair (darkDecls: inverse-fg on inverse-bg)
    ["inverse-fg/inverse-bg", tokens.ink, tokens.surface],
  ];
}

/**
 * Pure scheme derivation for ThemeToggle tests (cookie + device).
 * data-theme (when set) wins; else cookie; else device preference.
 */
export function deriveColorScheme(input: {
  dataTheme?: ColorSchemePreference | null;
  cookie?: ColorSchemePreference | null;
  deviceDark: boolean;
}): ColorSchemePreference {
  if (input.dataTheme === "light" || input.dataTheme === "dark") return input.dataTheme;
  if (input.cookie === "light" || input.cookie === "dark") return input.cookie;
  return input.deviceDark ? "dark" : "light";
}
