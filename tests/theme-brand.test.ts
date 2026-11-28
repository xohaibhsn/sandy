/**
 * THEME-02 — brand presets, custom mix, contrast guard, CSS emission, key lists.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { installTsResolveHook } from "./orders-test-support.mjs";

installTsResolveHook();

const {
  THEME_PRESETS,
  isValidHex,
  hexToRgb,
  mix,
  contrastRatio,
  buildBrandTokens,
  themeCss,
  validateThemeSetting,
  assertThemeBatchValid,
  isThemeContentKey,
} = await import("../lib/theme.ts");

const { SUPER_ADMIN_ONLY_SITE_CONTENT_KEYS } = await import("../lib/adminPermissions.ts");
const {
  INTERNAL_SITE_CONTENT_KEYS,
  filterSiteContentForPublic,
  isInternalSiteContentKey,
} = await import("../lib/siteContentVisibility.ts");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("THEME_PRESETS exact values", () => {
  it("purple matches current :root default", () => {
    assert.deepEqual(THEME_PRESETS.purple, {
      brand: "#5B21B6",
      brandDark: "#4C1D95",
      brand50: "#F5F3FF",
      brand100: "#EDE9FE",
      brandRgb: "91, 33, 182",
    });
  });
  it("green exact", () => {
    assert.deepEqual(THEME_PRESETS.green, {
      brand: "#15803D",
      brandDark: "#166534",
      brand50: "#F0FDF4",
      brand100: "#DCFCE7",
      brandRgb: "21, 128, 61",
    });
  });
  it("navy exact", () => {
    assert.deepEqual(THEME_PRESETS.navy, {
      brand: "#1E3A8A",
      brandDark: "#172554",
      brand50: "#EFF6FF",
      brand100: "#DBEAFE",
      brandRgb: "30, 58, 138",
    });
  });
});

describe("buildBrandTokens emit-nothing cases", () => {
  it("purple / empty / whitespace → null tokens (no CSS)", () => {
    assert.equal(buildBrandTokens("purple").tokens, null);
    assert.equal(buildBrandTokens("").tokens, null);
    assert.equal(buildBrandTokens(null).tokens, null);
    assert.equal(buildBrandTokens(undefined).tokens, null);
    assert.equal(buildBrandTokens("  ").tokens, null);
  });
  it("invalid preset → null tokens + error", () => {
    const r = buildBrandTokens("red");
    assert.equal(r.tokens, null);
    assert.ok(r.error);
  });
  it("green / navy return preset tokens", () => {
    assert.deepEqual(buildBrandTokens("green").tokens, THEME_PRESETS.green);
    assert.deepEqual(buildBrandTokens("navy").tokens, THEME_PRESETS.navy);
  });
});

describe("hex / mix / rgb", () => {
  it("isValidHex strict", () => {
    assert.equal(isValidHex("#0E7490"), true);
    assert.equal(isValidHex("#0e7490"), true);
    assert.equal(isValidHex("#FFF"), false);
    assert.equal(isValidHex("red"), false);
    assert.equal(isValidHex("#0E7490;"), false);
    assert.equal(isValidHex("red;}</style><script>"), false);
  });
  it("hexToRgb", () => {
    assert.deepEqual(hexToRgb("#5B21B6"), { r: 91, g: 33, b: 182 });
    assert.equal(hexToRgb("red"), null);
  });
  it("custom mixing + rgb", () => {
    const r = buildBrandTokens("custom", "#0E7490");
    assert.ok(r.tokens);
    assert.equal(r.tokens!.brand, "#0E7490");
    assert.equal(r.tokens!.brandDark, mix("#0E7490", "#000000", 20));
    assert.equal(r.tokens!.brand50, mix("#0E7490", "#FFFFFF", 95));
    assert.equal(r.tokens!.brand100, mix("#0E7490", "#FFFFFF", 88));
    assert.equal(r.tokens!.brandRgb, "14, 116, 144");
  });
});

describe("contrast maths", () => {
  it("#FFFFFF vs #5B21B6 ≈ 8.7", () => {
    const ratio = contrastRatio("#FFFFFF", "#5B21B6");
    assert.ok(ratio > 8.5 && ratio < 9.0, `got ${ratio}`);
  });
  it("#FFFF00 (yellow) vs white < 4.5 → rejected", () => {
    const ratio = contrastRatio("#FFFFFF", "#FFFF00");
    assert.ok(ratio < 4.5, `got ${ratio}`);
    const built = buildBrandTokens("custom", "#FFFF00");
    assert.equal(built.tokens, null);
    assert.ok(built.error && /contrast/i.test(built.error));
  });
  it("#FACC15 rejected", () => {
    const built = buildBrandTokens("custom", "#FACC15");
    assert.equal(built.tokens, null);
  });
});

describe("themeCss safety", () => {
  it("emits only the five validated vars", () => {
    const css = themeCss(THEME_PRESETS.green);
    assert.equal(
      css,
      ":root{--brand:#15803D;--brand-dark:#166534;--brand-50:#F0FDF4;--brand-100:#DCFCE7;--brand-rgb:21, 128, 61;}"
    );
    assert.equal((css.match(/--/g) || []).length, 5);
  });
  it("injection strings are rejected before CSS", () => {
    const evil = "red;}</style><script>";
    assert.equal(isValidHex(evil), false);
    const built = buildBrandTokens("custom", evil);
    assert.equal(built.tokens, null);
    const v = validateThemeSetting("theme_brand_hex", evil);
    assert.equal(v.ok, false);
  });
});

describe("validateThemeSetting + batch", () => {
  it("accepts allowed presets", () => {
    for (const p of ["purple", "green", "navy", "custom"]) {
      const r = validateThemeSetting("theme_preset", p);
      assert.equal(r.ok, true);
      if (r.ok) assert.equal(r.value, p);
    }
  });
  it("rejects bad preset", () => {
    const r = validateThemeSetting("theme_preset", "orange");
    assert.equal(r.ok, false);
  });
  it("rejects low-contrast hex", () => {
    const r = validateThemeSetting("theme_brand_hex", "#FACC15");
    assert.equal(r.ok, false);
  });
  it("custom batch without hex fails", () => {
    const g = assertThemeBatchValid([{ contentKey: "theme_preset", safeValue: "custom" }]);
    assert.equal(g.ok, false);
  });
  it("custom batch with good hex ok", () => {
    const g = assertThemeBatchValid([
      { contentKey: "theme_preset", safeValue: "custom" },
      { contentKey: "theme_brand_hex", safeValue: "#0E7490" },
    ]);
    assert.equal(g.ok, true);
  });
  it("green batch ok without hex", () => {
    const g = assertThemeBatchValid([{ contentKey: "theme_preset", safeValue: "green" }]);
    assert.equal(g.ok, true);
  });
});

describe("keys are SA-only + internal", () => {
  it("theme keys in SUPER_ADMIN_ONLY and INTERNAL lists", () => {
    assert.equal(SUPER_ADMIN_ONLY_SITE_CONTENT_KEYS.has("theme_preset"), true);
    assert.equal(SUPER_ADMIN_ONLY_SITE_CONTENT_KEYS.has("theme_brand_hex"), true);
    assert.equal(isInternalSiteContentKey("theme_preset"), true);
    assert.equal(isInternalSiteContentKey("theme_brand_hex"), true);
    assert.equal(isThemeContentKey("theme_preset"), true);
    assert.ok(INTERNAL_SITE_CONTENT_KEYS.includes("theme_preset"));
    assert.ok(INTERNAL_SITE_CONTENT_KEYS.includes("theme_brand_hex"));
  });
  it("anonymous GET filter drops theme keys", () => {
    const anon = filterSiteContentForPublic(
      { theme_preset: "green", theme_brand_hex: "#15803D", cart_title: "Cart" },
      { isStaff: false }
    );
    assert.equal("theme_preset" in anon, false);
    assert.equal("theme_brand_hex" in anon, false);
    assert.equal(anon.cart_title, "Cart");
  });
});

describe("layout emits sandy-theme only when tokens != null", () => {
  it("static: layout imports buildBrandTokens/themeCss and uses sandy-theme id", () => {
    const src = fs.readFileSync(path.join(root, "app/layout.tsx"), "utf8");
    assert.ok(src.includes('from "@/lib/theme"'));
    assert.ok(src.includes("buildBrandTokens"));
    assert.ok(src.includes("themeCss"));
    assert.ok(src.includes('id="sandy-theme"'));
    assert.ok(src.includes("themeOverride"));
    assert.ok(src.includes("theme_preset"));
    assert.ok(src.includes("theme_brand_hex"));
  });
  it("ThemeSettingsPanel mounted in sidhu for super_admin", () => {
    const src = fs.readFileSync(path.join(root, "app/sidhu/page.tsx"), "utf8");
    assert.ok(src.includes("ThemeSettingsPanel"));
    assert.ok(
      /adminRole==="super_admin"\s*&&\s*<ThemeSettingsPanel\s*\/>/.test(src) ||
        /adminRole==="super_admin" && <ThemeSettingsPanel \/>/.test(src)
    );
  });
});
