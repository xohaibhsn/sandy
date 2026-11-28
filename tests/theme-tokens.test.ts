import assert from "node:assert/strict";
import { describe, it } from "node:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const SCOPE = [
  "app/globals.css",
  "app/not-found.tsx",
  "app/HomeClient.tsx",
  "app/about/page.tsx",
  "app/contact/page.tsx",
  "app/faq/FaqClient.tsx",
  "app/cart/page.tsx",
  "app/cart/success/page.tsx",
  "app/order-tracking/page.tsx",
  "app/products/ProductsClient.tsx",
  "app/products/[slug]/ProductDetail.tsx",
  "app/category/[slug]/CategoryClient.tsx",
  "app/blog/[slug]/BlogPostClient.tsx",
  "components/blog/BlogListClient.tsx",
  "app/terms/page.tsx",
  "app/privacy-policy/page.tsx",
  "app/refund-policy/page.tsx",
  "app/shipping-policy/page.tsx",
  "app/account/AccountShell.tsx",
  "app/account/login/page.tsx",
  "app/account/profile/page.tsx",
  "app/account/orders/page.tsx",
  "app/account/orders/[orderId]/page.tsx",
  "app/account/wishlist/page.tsx",
  "components/Navbar.tsx",
  "components/SiteFooter.tsx",
  "components/HeroSlider.tsx",
  "components/WhatsAppButton.tsx",
  "components/WishlistButton.tsx",
  "components/RelatedProducts.tsx",
  "components/checkout/AdvanceDeliveryFields.tsx",
  "components/checkout/CodOtpStep.tsx",
] as const;

const HEX = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g;
const RGB_RAW = /rgba?\(\s*(?![\s\S]*var\()[^)]+\)/gi;
const VAR_USE = /var\(\s*(--[A-Za-z0-9-_]+)\s*\)/g;
const ROOT_DECL = /(--[A-Za-z0-9-_]+)\s*:\s*([^;]+);/g;

/** Allowlist: colour literals that may remain outside :root token values. */
const ALLOWLIST = new Set(
  fs
    .readFileSync(path.join(root, "tests/fixtures/theme-token-allowlist.txt"), "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
);

function stripRootBlock(css: string): { root: string; rest: string } {
  const m = css.match(/:root\s*\{/);
  if (!m || m.index === undefined) return { root: "", rest: css };
  const start = m.index;
  let depth = 0;
  let end = -1;
  for (let i = css.indexOf("{", start); i < css.length; i++) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}") {
      depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }
  if (end < 0) return { root: "", rest: css };
  return { root: css.slice(start, end), rest: css.slice(0, start) + css.slice(end) };
}

function loadSnapshot(): Map<string, string> {
  const snapPath = path.join(root, "tests/fixtures/theme-token-snapshot.txt");
  const map = new Map<string, string>();
  for (const line of fs.readFileSync(snapPath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    // Comment lines only (not hex literals like "#111111\t--ink\t...")
    if (!t || t.startsWith("# ") || t === "#" || t.startsWith("literal\t") || t === "literal\ttoken\tvalue") continue;
    const parts = t.split("\t");
    if (parts.length < 3) continue;
    const token = parts[1];
    const value = parts.slice(2).join("\t");
    if (token && value) map.set(token, value.trim());
  }
  return map;
}

describe("THEME-01 storefront colour tokens", () => {
  it("in-scope files have no raw colour literals outside allowlist / :root values", () => {
    const offenders: string[] = [];
    for (const rel of SCOPE) {
      const full = path.join(root, rel);
      let text = fs.readFileSync(full, "utf8");
      if (rel === "app/globals.css") {
        text = stripRootBlock(text).rest;
      }
      const lines = text.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const hexes = line.match(HEX) || [];
        const rgbs = line.match(RGB_RAW) || [];
        for (const lit of [...hexes, ...rgbs]) {
          const key = `${rel}:${i + 1}:${lit}`;
          const reasonKey = `${rel}:${i + 1}`;
          if (ALLOWLIST.has(reasonKey) || ALLOWLIST.has(key)) continue;
          offenders.push(key);
        }
      }
    }
    assert.equal(offenders.length, 0, offenders.slice(0, 20).join("\n"));
  });

  it("every var(--token) used in scope is defined in :root", () => {
    const globals = fs.readFileSync(path.join(root, "app/globals.css"), "utf8");
    const { root: rootBlock } = stripRootBlock(globals);
    const defined = new Set<string>();
    for (const m of rootBlock.matchAll(ROOT_DECL)) {
      defined.add(m[1]);
    }
    const missing: string[] = [];
    for (const rel of SCOPE) {
      const text = fs.readFileSync(path.join(root, rel), "utf8");
      for (const m of text.matchAll(VAR_USE)) {
        const tok = m[1];
        // font vars come from next/font — skip
        if (tok.startsWith("--font-")) continue;
        if (!defined.has(tok)) missing.push(`${rel}:${tok}`);
      }
    }
    assert.equal(missing.length, 0, missing.slice(0, 30).join("\n"));
  });

  it("every snapshot token value in :root equals the inventory literal", () => {
    const snap = loadSnapshot();
    assert.ok(snap.size >= 30, `snapshot too small: ${snap.size}`);
    const globals = fs.readFileSync(path.join(root, "app/globals.css"), "utf8");
    const { root: rootBlock } = stripRootBlock(globals);
    const actual = new Map<string, string>();
    for (const m of rootBlock.matchAll(ROOT_DECL)) {
      actual.set(m[1], m[2].trim());
    }
    const mismatches: string[] = [];
    for (const [tok, expected] of snap) {
      const got = actual.get(tok);
      if (got === undefined) {
        mismatches.push(`missing ${tok}`);
        continue;
      }
      // Compare case-insensitive for hex; whitespace-insensitive for rgb channels
      const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();
      if (norm(got) !== norm(expected)) {
        mismatches.push(`${tok}: expected ${expected} got ${got}`);
      }
    }
    assert.equal(mismatches.length, 0, mismatches.slice(0, 20).join("\n"));
  });
});
