import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { installTsResolveHook } from "./orders-test-support.mjs";

installTsResolveHook();

const { buildProductCategoryOptions } = await import("../lib/adminCategoryOptions.ts");

const accessories = { id: 1, name: "Accessories", active: 1 };
const gadgets = { id: 2, name: "Gadgets", active: 1 };
const subscription = { id: 3, name: "Subscription", active: 0 };

describe("buildProductCategoryOptions", () => {
  it("list empty + current set → current shown as not found", () => {
    const opts = buildProductCategoryOptions([], "Accessories");
    assert.equal(opts.length, 1);
    assert.equal(opts[0].value, "Accessories");
    assert.equal(opts[0].label, "Accessories (not found)");
  });

  it("current inactive → shown and marked", () => {
    const opts = buildProductCategoryOptions(
      [accessories, gadgets, subscription],
      "Subscription"
    );
    assert.equal(opts[0].value, "Subscription");
    assert.equal(opts[0].label, "Subscription (inactive)");
    assert.deepEqual(
      opts.slice(1).map((o) => o.value),
      ["Accessories", "Gadgets"]
    );
  });

  it("current missing → shown as not found plus active list", () => {
    const opts = buildProductCategoryOptions([accessories, gadgets], "Old Name");
    assert.equal(opts[0].value, "Old Name");
    assert.equal(opts[0].label, "Old Name (not found)");
    assert.deepEqual(
      opts.slice(1).map((o) => o.value),
      ["Accessories", "Gadgets"]
    );
  });

  it("normal → active list includes current", () => {
    const opts = buildProductCategoryOptions([accessories, gadgets, subscription], "Accessories");
    assert.deepEqual(
      opts.map((o) => o.value),
      ["Accessories", "Gadgets"]
    );
    assert.ok(opts.some((o) => o.value === "Accessories" && o.label === "Accessories"));
  });

  it("empty current → Select a category first", () => {
    const opts = buildProductCategoryOptions([accessories, gadgets], "");
    assert.equal(opts[0].value, "");
    assert.equal(opts[0].label, "Select a category");
    assert.deepEqual(
      opts.slice(1).map((o) => o.value),
      ["Accessories", "Gadgets"]
    );
  });
});
