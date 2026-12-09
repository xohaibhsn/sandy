import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { installTsResolveHook } from "./orders-test-support.mjs";

installTsResolveHook();

const {
  blogBulkPayload,
  productBulkPayload,
  runBulkSequential,
} = await import("../lib/bulkRunner.ts");

describe("bulkRunner", () => {
  it("runs sequentially and stops on first error", async () => {
    const calls: number[] = [];
    const result = await runBulkSequential([1, 2, 3, 4], async (item) => {
      calls.push(item);
      if (item === 3) return { ok: false, error: "boom" };
      return { ok: true };
    });
    assert.deepEqual(calls, [1, 2, 3]);
    assert.equal(result.stoppedEarly, true);
    assert.equal(result.completed.length, 2);
    assert.equal(result.failed && result.failed.ok === false ? result.failed.index : -1, 2);
    assert.equal(result.failed && result.failed.ok === false ? result.failed.error : "", "boom");
  });

  it("product bulk payload equals edit save fields with toggled active", () => {
    const row = {
      id: 9,
      name: "Phone Case",
      slug: "phone-case",
      short_description: "short",
      description: "desc",
      price: 999,
      category: "Accessories",
      badge: null,
      image: "/x.png",
      track_inventory: 1,
      stock_quantity: 3,
      full_description: "full",
      features: "f",
      seo_title: "t",
      meta_description: "m",
      focus_keyword: "k",
      active: 1,
      product_type: "physical",
      tax_class_id: 2,
      requires_shipping: 1,
    };
    const payload = productBulkPayload(row, 0);
    assert.equal(payload.active, 0);
    assert.equal(payload.id, 9);
    assert.equal(payload.name, "Phone Case");
    assert.equal(payload.slug, "phone-case");
    assert.equal(payload.track_inventory, 1);
    assert.equal(payload.stock_quantity, 3);
    assert.equal(payload.product_type, "physical");
    assert.equal(payload.tax_class_id, 2);
    assert.equal(payload.requires_shipping, 1);
  });

  it("blog bulk payload toggles only status", () => {
    const row = {
      id: 4,
      title: "Hello",
      slug: "hello",
      excerpt: "e",
      content: "c",
      category: "Guides",
      emoji: "📝",
      badge: "guide",
      badgeText: "Guide",
      featured_image: "",
      meta_title: "mt",
      meta_description: "md",
      focus_keyword: "fk",
      status: "published",
      featured: 1,
      canonical_url: "",
      faqs: [],
    };
    const payload = blogBulkPayload(row, "draft");
    assert.equal(payload.status, "draft");
    assert.equal(payload.id, 4);
    assert.equal(payload.title, "Hello");
    assert.equal(payload.featured, true);
  });
});
