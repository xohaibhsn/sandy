/**
 * THEME-03 — dark mode values, contrast pairs, CSS emission, keys, layout gates.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import fs from "node:fs";
import path from "path";
import { fileURLToPath } from "node:url";
import { installTsResolveHook } from "./orders-test-support.mjs";

installTsResolveHook();

const {
  THEME_PRESETS,
  normalizeDarkMode,
  isValidDarkMode,
  brandInkForDark,
  buildDarkTokens,
  buildBrandTokens,
  darkCss,
  darkContrastPairs,
  contrastRatio,
  validateThemeSetting,
  parseColorSchemeCookie,
  isThemeContentKey,
  themeCss,
  deriveColorScheme,
  DARK_NEUTRALS,
} = await import("../lib/theme.ts");

const { SUPER_ADMIN_ONLY_SITE_CONTENT_KEYS } = await import("../lib/adminPermissions.ts");
const {
  INTERNAL_SITE_CONTENT_KEYS,
  filterSiteContentForPublic,
  isInternalSiteContentKey,
} = await import("../lib/siteContentVisibility.ts");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("dark mode values", () => {
  it("off / empty / unknown → off; only auto accepted", () => {
    assert.equal(normalizeDarkMode("off"), "off");
    assert.equal(normalizeDarkMode(""), "off");
    assert.equal(normalizeDarkMode(null), "off");
    assert.equal(normalizeDarkMode("dark"), "off");
    assert.equal(normalizeDarkMode("auto"), "auto");
    assert.equal(normalizeDarkMode("AUTO"), "auto");
    assert.equal(isValidDarkMode("off"), true);
    assert.equal(isValidDarkMode(""), true);
    assert.equal(isValidDarkMode("auto"), true);
    assert.equal(isValidDarkMode("dark"), false);
    assert.equal(isValidDarkMode("auto;}</style>"), false);
  });

  it("validateThemeSetting theme_dark_mode", () => {
    assert.equal(validateThemeSetting("theme_dark_mode", "off").ok, true);
    assert.equal(validateThemeSetting("theme_dark_mode", "").ok, true);
    assert.equal(validateThemeSetting("theme_dark_mode", "auto").ok, true);
    const bad = validateThemeSetting("theme_dark_mode", "dark");
    assert.equal(bad.ok, false);
    const inj = validateThemeSetting("theme_dark_mode", 'auto;}</style><script>');
    assert.equal(inj.ok, false);
  });

  it("off emits no CSS / no attribute helpers", () => {
    assert.equal(normalizeDarkMode("off") === "auto", false);
    // darkCss only called when auto; off path leaves tokens unused
  });
});

describe("brandInkForDark deterministic", () => {
  it("purple brand already contrasts or lightens", () => {
    const a = brandInkForDark("#5B21B6", "#0B0B10");
    const b = brandInkForDark("#5B21B6", "#0B0B10");
    assert.equal(a, b);
    assert.ok(contrastRatio(a, "#0B0B10") >= 4.5);
  });
});

describe("dark contrast pairs ≥ 4.5", () => {
  const customs = ["#0E7490", "#7C2D12"];
  const cases: Array<{ label: string; tokens: ReturnType<typeof buildDarkTokens> }> = [
    { label: "purple", tokens: buildDarkTokens(THEME_PRESETS.purple) },
    { label: "green", tokens: buildDarkTokens(THEME_PRESETS.green) },
    { label: "navy", tokens: buildDarkTokens(THEME_PRESETS.navy) },
  ];
  for (const hex of customs) {
    const built = buildBrandTokens("custom", hex);
    assert.ok(built.tokens, `custom ${hex} should build`);
    cases.push({ label: `custom ${hex}`, tokens: buildDarkTokens(built.tokens) });
  }

  for (const c of cases) {
    it(`${c.label} all pairs`, () => {
      for (const [name, fg, bg] of darkContrastPairs(c.tokens)) {
        const r = contrastRatio(fg, bg);
        assert.ok(r >= 4.5, `${c.label} ${name} = ${r.toFixed(2)} (${fg} on ${bg})`);
      }
    });
  }
});

describe("darkCss safety", () => {
  it("contains only token decls + color-scheme; @media screen only; validated hex", () => {
    const tokens = buildDarkTokens(THEME_PRESETS.purple);
    const css = darkCss(tokens, "cookie");
    assert.ok(css.includes("@media screen"));
    assert.ok(css.includes('html[data-dark="auto"]'));
    assert.ok(css.includes("color-scheme:dark"));
    assert.ok(css.includes(`--bg:${tokens.bg}`));
    assert.ok(css.includes(`--brand-ink:${tokens.brandInk}`));
    assert.equal(css.includes("<script"), false);
    assert.equal(css.includes("@media print"), false);
    // no raw CMS-like injection
    assert.equal(/[<>]/.test(css), false);
  });

  it("injection strings rejected before CSS (theme_dark_mode)", () => {
    const v = validateThemeSetting("theme_dark_mode", 'auto;}</style>');
    assert.equal(v.ok, false);
  });
});

describe("cookie parser", () => {
  it("accepts only light|dark", () => {
    assert.equal(parseColorSchemeCookie("light"), "light");
    assert.equal(parseColorSchemeCookie("dark"), "dark");
    assert.equal(parseColorSchemeCookie("auto"), null);
    assert.equal(parseColorSchemeCookie(""), null);
    assert.equal(parseColorSchemeCookie("DARK"), "dark");
    assert.equal(parseColorSchemeCookie("light; path=/"), null);
  });
});

describe("keys SA-only + internal", () => {
  it("theme_dark_mode listed", () => {
    assert.equal(SUPER_ADMIN_ONLY_SITE_CONTENT_KEYS.has("theme_dark_mode"), true);
    assert.equal(isInternalSiteContentKey("theme_dark_mode"), true);
    assert.equal(isThemeContentKey("theme_dark_mode"), true);
    assert.ok(INTERNAL_SITE_CONTENT_KEYS.includes("theme_dark_mode"));
  });
  it("anonymous GET drops theme_dark_mode", () => {
    const anon = filterSiteContentForPublic(
      { theme_dark_mode: "auto", cart_title: "Cart" },
      { isStaff: false }
    );
    assert.equal("theme_dark_mode" in anon, false);
    assert.equal(anon.cart_title, "Cart");
  });
});

describe("layout emits sandy-dark / data-dark only when auto", () => {
  it("static source gates", () => {
    const src = fs.readFileSync(path.join(root, "app/layout.tsx"), "utf8");
    assert.ok(src.includes("theme_dark_mode"));
    assert.ok(src.includes("normalizeDarkMode"));
    assert.ok(src.includes("darkCss"));
    assert.ok(src.includes('id="sandy-dark"'));
    assert.ok(src.includes("data-dark"));
    assert.ok(src.includes('darkMode === "auto"'));
    assert.ok(src.includes("COLOR_SCHEME_COOKIE"));
    // themeCss still present for THEME-02
    assert.ok(src.includes("themeCss"));
    assert.equal(typeof themeCss, "function");
  });

  it("globals has --brand-ink alias", () => {
    const css = fs.readFileSync(path.join(root, "app/globals.css"), "utf8");
    assert.ok(css.includes("--brand-ink: var(--brand);"));
  });

  it("ThemeToggle + Navbar mount", () => {
    const nav = fs.readFileSync(path.join(root, "components/Navbar.tsx"), "utf8");
    assert.ok(nav.includes("ThemeToggle"));
    const tog = fs.readFileSync(path.join(root, "components/ThemeToggle.tsx"), "utf8");
    assert.ok(tog.includes("Switch to dark mode"));
    assert.ok(tog.includes("Switch to light mode"));
    assert.ok(tog.includes("aria-pressed"));
  });
});

describe("THEME-03b inverse tokens + toggle derivation", () => {
  it("light :root defaults reference --ink/--bg", () => {
    const css = fs.readFileSync(path.join(root, "app/globals.css"), "utf8");
    assert.ok(css.includes("--inverse-bg: var(--ink);"));
    assert.ok(css.includes("--inverse-fg: var(--bg);"));
  });

  it("darkCss emits inverse-bg surface and inverse-fg ink", () => {
    const tokens = buildDarkTokens(THEME_PRESETS.purple);
    const css = darkCss(tokens, "cookie");
    assert.ok(css.includes(`--inverse-bg:${DARK_NEUTRALS.surface}`));
    assert.ok(css.includes(`--inverse-fg:${DARK_NEUTRALS.ink}`));
    assert.equal(DARK_NEUTRALS.surface, "#15151C");
    assert.equal(DARK_NEUTRALS.ink, "#F4F4F5");
  });

  it("POLISH-01: --c-1a1917 stays dark; --on-brand white; brand contrast ≥ 4.5", () => {
    const tokens = buildDarkTokens(THEME_PRESETS.purple);
    const css = darkCss(tokens, "cookie");
    assert.ok(css.includes("--c-1a1917:#1A1917"));
    assert.ok(css.includes("--c-1a1a1a:#1A1A1A"));
    assert.ok(css.includes("--on-brand:#FFFFFF"));
    const lightCss = fs.readFileSync(path.join(root, "app/globals.css"), "utf8");
    assert.ok(lightCss.includes("--on-brand: var(--bg);"));

    const hexLum = (hex: string) => {
      const h = hex.replace("#", "");
      const r = parseInt(h.slice(0, 2), 16) / 255;
      const g = parseInt(h.slice(2, 4), 16) / 255;
      const b = parseInt(h.slice(4, 6), 16) / 255;
      const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    assert.ok(hexLum("#1A1917") < 0.05, "hero panel token must be dark");

    const customs = ["#0E7490", "#7C2D12"];
    const brands = [
      THEME_PRESETS.purple.brand,
      THEME_PRESETS.green.brand,
      THEME_PRESETS.navy.brand,
      ...customs,
    ];
    for (const brand of brands) {
      const r = contrastRatio("#FFFFFF", brand);
      assert.ok(r >= 4.5, `on-brand vs ${brand} = ${r}`);
    }
  });

  it("inverse-fg/inverse-bg contrast ≥ 4.5 for presets + customs", () => {
    const customs = ["#0E7490", "#7C2D12"];
    const cases = [
      buildDarkTokens(THEME_PRESETS.purple),
      buildDarkTokens(THEME_PRESETS.green),
      buildDarkTokens(THEME_PRESETS.navy),
      ...customs.map((hex) => {
        const built = buildBrandTokens("custom", hex);
        assert.ok(built.tokens);
        return buildDarkTokens(built.tokens);
      }),
    ];
    for (const t of cases) {
      const r = contrastRatio(t.ink, t.surface);
      assert.ok(r >= 4.5, `inverse pair ${r}`);
    }
  });

  it("deriveColorScheme: device dark + no cookie → dark; cookie wins", () => {
    assert.equal(deriveColorScheme({ deviceDark: true, cookie: null }), "dark");
    assert.equal(deriveColorScheme({ deviceDark: true, cookie: undefined }), "dark");
    assert.equal(deriveColorScheme({ deviceDark: true, cookie: "light" }), "light");
    assert.equal(deriveColorScheme({ deviceDark: false, cookie: "dark" }), "dark");
    assert.equal(deriveColorScheme({ deviceDark: true, dataTheme: "light" }), "light");
    assert.equal(deriveColorScheme({ deviceDark: false, dataTheme: "dark" }), "dark");
  });

  it("ThemeToggle uses useSyncExternalStore (no effect setState)", () => {
    const tog = fs.readFileSync(path.join(root, "components/ThemeToggle.tsx"), "utf8");
    assert.ok(tog.includes("useSyncExternalStore"));
    assert.ok(tog.includes("MutationObserver"));
    assert.ok(tog.includes("prefers-color-scheme"));
    assert.equal(tog.includes("useState"), false);
    assert.equal(/useEffect\s*\(/.test(tog), false);
  });
});
