/**
 * POLISH-01: ProductTypeField hint colour + schema self-fetch markers.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import fs from "node:fs";
import path from "path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function relLuminance(hex: string): number {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(fg: string, bg: string): number {
  const L1 = relLuminance(fg);
  const L2 = relLuminance(bg);
  const lighter = Math.max(L1, L2);
  const darker = Math.min(L1, L2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("ProductTypeField hint colour", () => {
  it("exports muted #666 (not white-on-white) with contrast ≥ 4.5 on white modal", () => {
    const src = fs.readFileSync(path.join(root, "components/admin/ProductTypeField.tsx"), "utf8");
    const m = src.match(/export const PRODUCT_TYPE_HINT_COLOR = "([^"]+)"/);
    assert.ok(m, "PRODUCT_TYPE_HINT_COLOR export missing");
    assert.equal(m![1], "#666");
    assert.equal(src.includes("rgba(255,255,255"), false);
    assert.ok(contrast("#666666", "#FFFFFF") >= 4.5);
  });

  it("source self-fetches meta on mount; no schemaReady prop", () => {
    const src = fs.readFileSync(path.join(root, "components/admin/ProductTypeField.tsx"), "utf8");
    assert.ok(src.includes("/api/admin-products?meta=1"));
    assert.ok(src.includes('data-schema-ready="loading"'));
    assert.equal(src.includes("schemaReady"), false);
    const sidhu = fs.readFileSync(path.join(root, "app/sidhu/page.tsx"), "utf8");
    assert.equal(sidhu.includes("schemaReady="), false);
    assert.ok(sidhu.includes("<ProductTypeField value={editProduct.product_type} onChange="));
  });
});
