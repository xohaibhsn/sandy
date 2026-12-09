/**
 * CMS-SEO-P6 — menus validator, defaults, parse fallback, SA-only + public keys.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { installTsResolveHook } from "./orders-test-support.mjs";

installTsResolveHook();

const {
  DEFAULT_FOOTER_MENU,
  DEFAULT_HEADER_MENU,
  MENU_FOOTER_KEY,
  MENU_HEADER_KEY,
  isMenuContentKey,
  parseMenuJson,
  validateMenuSetting,
} = await import("../lib/menus.ts");

const { SUPER_ADMIN_ONLY_SITE_CONTENT_KEYS } = await import("../lib/adminPermissions.ts");
const { filterSiteContentForPublic, isInternalSiteContentKey } = await import(
  "../lib/siteContentVisibility.ts"
);

describe("menu defaults match today's storefront labels/hrefs", () => {
  it("header defaults", () => {
    assert.deepEqual(
      DEFAULT_HEADER_MENU.map((i) => ({ label: i.label, href: i.href, kind: i.kind })),
      [
        { label: "Home", href: "/", kind: "link" },
        { label: "Products", href: "/products", kind: "link" },
        { label: "Categories", href: "", kind: "categories" },
        { label: "Track Order", href: "/order-tracking", kind: "link" },
        { label: "Blog", href: "/blog", kind: "link" },
        { label: "Contact", href: "/contact", kind: "link" },
      ]
    );
  });
  it("footer defaults", () => {
    assert.deepEqual(
      DEFAULT_FOOTER_MENU.map((i) => ({ label: i.label, href: i.href })),
      [
        { label: "Privacy Policy", href: "/privacy-policy" },
        { label: "Terms & Conditions", href: "/terms" },
        { label: "Refund Policy", href: "/refund-policy" },
        { label: "Shipping Policy", href: "/shipping-policy" },
        { label: "FAQ", href: "/faq" },
      ]
    );
  });
});

describe("validateMenuSetting accept matrix", () => {
  it("accepts empty clear", () => {
    assert.equal(validateMenuSetting(MENU_HEADER_KEY, "").ok, true);
    assert.equal(validateMenuSetting(MENU_HEADER_KEY, "   ").ok, true);
    assert.equal(validateMenuSetting(MENU_FOOTER_KEY, null).ok, true);
  });
  it("accepts valid header with categories + https newTab", () => {
    const r = validateMenuSetting(MENU_HEADER_KEY, [
      { label: "Home", href: "/", newTab: false, kind: "link" },
      { label: "Cats", href: "", newTab: false, kind: "categories" },
      { label: "Docs", href: "https://example.com/a", newTab: true, kind: "link" },
    ]);
    assert.equal(r.ok, true);
    if (r.ok) {
      const arr = JSON.parse(r.value);
      assert.equal(arr.length, 3);
      assert.equal(arr[2].newTab, true);
    }
  });
  it("accepts valid footer links", () => {
    const r = validateMenuSetting(MENU_FOOTER_KEY, DEFAULT_FOOTER_MENU);
    assert.equal(r.ok, true);
  });
});

describe("validateMenuSetting reject matrix", () => {
  const badCases: { name: string; key: string; value: unknown; includes: string }[] = [
    {
      name: "HTML in label",
      key: MENU_HEADER_KEY,
      value: [{ label: "<b>Home</b>", href: "/", kind: "link" }],
      includes: "plain text",
    },
    {
      name: "control char in label",
      key: MENU_HEADER_KEY,
      value: [{ label: "Home\u0000", href: "/", kind: "link" }],
      includes: "plain text",
    },
    {
      name: "label too long",
      key: MENU_HEADER_KEY,
      value: [{ label: "x".repeat(41), href: "/", kind: "link" }],
      includes: "1–40",
    },
    {
      name: "empty label",
      key: MENU_HEADER_KEY,
      value: [{ label: "", href: "/", kind: "link" }],
      includes: "1–40",
    },
    {
      name: "header over 12",
      key: MENU_HEADER_KEY,
      value: Array.from({ length: 13 }, (_, i) => ({
        label: `L${i}`,
        href: `/p${i}`,
        kind: "link",
      })),
      includes: "at most 12",
    },
    {
      name: "footer over 20",
      key: MENU_FOOTER_KEY,
      value: Array.from({ length: 21 }, (_, i) => ({
        label: `L${i}`,
        href: `/p${i}`,
        kind: "link",
      })),
      includes: "at most 20",
    },
    {
      name: "double slash path",
      key: MENU_HEADER_KEY,
      value: [{ label: "X", href: "/a//b", kind: "link" }],
      includes: "href",
    },
    {
      name: "dot-dot path",
      key: MENU_HEADER_KEY,
      value: [{ label: "X", href: "/a/../b", kind: "link" }],
      includes: "href",
    },
    {
      name: "query in path",
      key: MENU_HEADER_KEY,
      value: [{ label: "X", href: "/a?x=1", kind: "link" }],
      includes: "href",
    },
    {
      name: "hash in path",
      key: MENU_HEADER_KEY,
      value: [{ label: "X", href: "/a#x", kind: "link" }],
      includes: "href",
    },
    {
      name: "http rejected",
      key: MENU_HEADER_KEY,
      value: [{ label: "X", href: "http://example.com", kind: "link" }],
      includes: "https",
    },
    {
      name: "javascript rejected",
      key: MENU_HEADER_KEY,
      value: [{ label: "X", href: "javascript:alert(1)", kind: "link" }],
      includes: "https",
    },
    {
      name: "data rejected",
      key: MENU_HEADER_KEY,
      value: [{ label: "X", href: "data:text/html,hi", kind: "link" }],
      includes: "https",
    },
    {
      name: "newTab on internal",
      key: MENU_HEADER_KEY,
      value: [{ label: "X", href: "/products", newTab: true, kind: "link" }],
      includes: "newTab",
    },
    {
      name: "two categories",
      key: MENU_HEADER_KEY,
      value: [
        { label: "A", href: "", kind: "categories" },
        { label: "B", href: "", kind: "categories" },
      ],
      includes: "at most one",
    },
    {
      name: "footer categories",
      key: MENU_FOOTER_KEY,
      value: [{ label: "Cats", href: "", kind: "categories" }],
      includes: "Footer",
    },
    {
      name: "not array",
      key: MENU_HEADER_KEY,
      value: { label: "X" },
      includes: "array",
    },
  ];

  for (const c of badCases) {
    it(`rejects: ${c.name}`, () => {
      const r = validateMenuSetting(c.key, c.value);
      assert.equal(r.ok, false);
      if (!r.ok) assert.match(r.error, new RegExp(c.includes, "i"));
    });
  }
});

describe("parseMenuJson read fallback", () => {
  it("empty/invalid → null (default branch)", () => {
    assert.equal(parseMenuJson("", "header"), null);
    assert.equal(parseMenuJson("not-json", "header"), null);
    assert.equal(parseMenuJson('{"x":1}', "footer"), null);
    assert.equal(parseMenuJson('[{"label":"<b>x</b>","href":"/"}]', "header"), null);
  });
  it("valid → items", () => {
    const raw = validateMenuSetting(MENU_HEADER_KEY, [
      { label: "Home", href: "/", kind: "link" },
    ]);
    assert.equal(raw.ok, true);
    if (raw.ok) {
      const parsed = parseMenuJson(raw.value, "header");
      assert.ok(parsed);
      assert.equal(parsed![0].href, "/");
    }
  });
});

describe("menu keys SA-only + public (not internal)", () => {
  it("keys registered", () => {
    assert.equal(isMenuContentKey(MENU_HEADER_KEY), true);
    assert.equal(isMenuContentKey(MENU_FOOTER_KEY), true);
    assert.equal(SUPER_ADMIN_ONLY_SITE_CONTENT_KEYS.has(MENU_HEADER_KEY), true);
    assert.equal(SUPER_ADMIN_ONLY_SITE_CONTENT_KEYS.has(MENU_FOOTER_KEY), true);
    assert.equal(isInternalSiteContentKey(MENU_HEADER_KEY), false);
    assert.equal(isInternalSiteContentKey(MENU_FOOTER_KEY), false);
  });
  it("anonymous GET keeps menu keys when present; drops theme", () => {
    const anon = filterSiteContentForPublic(
      {
        menu_header_json: "[]",
        menu_footer_json: "[]",
        theme_preset: "green",
        cart_title: "Cart",
      },
      { isStaff: false }
    );
    assert.equal("menu_header_json" in anon, true);
    assert.equal("menu_footer_json" in anon, true);
    assert.equal("theme_preset" in anon, false);
    assert.equal(anon.cart_title, "Cart");
  });
});
