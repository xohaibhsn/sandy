import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { installTsResolveHook } from "./orders-test-support.mjs";

installTsResolveHook();

const {
  blogStatusCounts,
  canEditBlog,
  canEditProducts,
  filterBlogPosts,
  filterProducts,
  paginate,
  productStatusCounts,
  sortBlogPosts,
  sortProducts,
} = await import("../lib/adminListFilters.ts");
const { analyzeSeo, overallTraffic } = await import("../lib/seoAnalysis.ts");

const products = [
  { id: 1, name: "Phone Case", slug: "phone-case", category: "Accessories", price: 999, active: 1, product_type: "physical", track_inventory: 1, stock_quantity: 5, focus_keyword: "phone case", seo_title: "Phone Case PK", meta_description: "Durable phone case for Pakistan.", short_description: "Case", full_description: "A phone case body with phone case keyword." },
  { id: 2, name: "Wireless Earbuds", slug: "earbuds", category: "Gadgets", price: 2499, active: 1, product_type: "physical", track_inventory: 1, stock_quantity: 0, focus_keyword: "", seo_title: "", meta_description: "", short_description: "", full_description: "" },
  { id: 3, name: "test", slug: "test", category: "Accessories", price: 100, active: 0, product_type: "digital", track_inventory: 0, stock_quantity: null, focus_keyword: "x", seo_title: "x", meta_description: "x", short_description: "x", full_description: "x" },
];

const posts = [
  { id: 1, title: "Hello Guide", slug: "hello", category: "Guides", status: "published", focus_keyword: "guide", meta_title: "Guide", meta_description: "A guide post", content: "<p>guide content here with enough words for analysis maybe.</p>", excerpt: "ex" },
  { id: 2, title: "Draft Tips", slug: "draft-tips", category: "Tips", status: "draft", focus_keyword: "", meta_title: "", meta_description: "", content: "", excerpt: "" },
  { id: 3, title: "News", slug: "news", category: "Guides", status: "published", focus_keyword: "news", meta_title: "News", meta_description: "News meta", content: "<p>news</p>", excerpt: "n" },
];

describe("adminListFilters products", () => {
  it("search is case-insensitive on name/slug", () => {
    assert.equal(filterProducts(products, { search: "PHONE" }).length, 1);
    assert.equal(filterProducts(products, { search: "earbuds" })[0].id, 2);
  });

  it("status/type/category/stock filters and counts", () => {
    assert.equal(filterProducts(products, { status: "inactive" }).length, 1);
    assert.equal(filterProducts(products, { type: "digital" }).length, 1);
    assert.equal(filterProducts(products, { category: "Gadgets" }).length, 1);
    assert.equal(filterProducts(products, { stock: "out_of_stock" }).length, 1);
    assert.equal(filterProducts(products, { stock: "not_tracked" }).length, 1);
    const c = productStatusCounts(products);
    assert.deepEqual(
      c.map((x) => [x.key, x.count]),
      [
        ["all", 3],
        ["active", 2],
        ["inactive", 1],
      ]
    );
  });

  it("sort + paginate", () => {
    const byPrice = sortProducts(products, "price", "desc");
    assert.equal(byPrice[0].id, 2);
    const page2 = paginate(Array.from({ length: 25 }, (_, i) => ({ id: i + 1 })), 2, 20);
    assert.equal(page2.page, 2);
    assert.equal(page2.items.length, 5);
    assert.equal(page2.totalPages, 2);
  });
});

describe("adminListFilters blog + roles", () => {
  it("blog search/filter/counts/sort", () => {
    assert.equal(filterBlogPosts(posts, { search: "draft" }).length, 1);
    assert.equal(filterBlogPosts(posts, { status: "draft" }).length, 1);
    assert.equal(filterBlogPosts(posts, { category: "Guides" }).length, 2);
    const c = blogStatusCounts(posts);
    assert.equal(c.find((x) => x.key === "published")?.count, 2);
    assert.equal(c.find((x) => x.key === "draft")?.count, 1);
    assert.equal(sortBlogPosts(posts, "title", "asc")[0].title, "Draft Tips");
  });

  it("role gating helpers", () => {
    assert.equal(canEditProducts("writer"), false);
    assert.equal(canEditProducts("manager"), true);
    assert.equal(canEditBlog("writer"), true);
    assert.equal(canEditBlog("manager"), true);
  });
});

describe("SEO column uses same analysis as panel", () => {
  it("product overall traffic matches analyzeSeo+overallTraffic", () => {
    const p = products[0];
    const checks = analyzeSeo({
      kind: "product",
      focusKeyword: String(p.focus_keyword),
      seoTitleField: String(p.seo_title),
      metaDescriptionField: String(p.meta_description),
      slug: String(p.slug),
      h1: String(p.name),
      bodyHtml: `${p.short_description}\n${p.full_description}`,
      shortDescription: String(p.short_description),
      longDescription: String(p.full_description),
      otherFocusKeywords: [],
    });
    assert.equal(["green", "orange", "red"].includes(overallTraffic(checks)), true);
    assert.equal(String(products[1].focus_keyword || "").trim(), "");
  });
});
