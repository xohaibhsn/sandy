/**
 * THEME-02 — brand colour presets + custom hex with WCAG contrast guard.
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

export const THEME_CONTENT_KEYS = ["theme_preset", "theme_brand_hex"] as const;
export type ThemeContentKey = (typeof THEME_CONTENT_KEYS)[number];

export function isThemeContentKey(key: unknown): key is ThemeContentKey {
  return THEME_CONTENT_KEYS.includes(String(key ?? "").trim() as ThemeContentKey);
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
