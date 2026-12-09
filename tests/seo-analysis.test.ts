import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { installTsResolveHook } from "./orders-test-support.mjs";

installTsResolveHook();

const {
  analyzeReadability,
  analyzeSeo,
  buildSerpPreview,
  fleschReadingEase,
  overallTraffic,
} = await import("../lib/seoAnalysis.ts");
const {
  blogSerpDescription,
  blogSerpTitle,
  productSerpDescription,
  productSerpTitle,
  serpDescription,
  serpTitle,
} = await import("../lib/seoMetadata.ts");
const { SITE_NAME } = await import("../lib/site.ts");

describe("seoMetadata storefront parity", () => {
  const fixtures = [
    {
      kind: "product" as const,
      input: {
        seo_title: "Phone Case PK",
        name: "Phone Case",
        meta_description: "A durable phone case for Pakistan buyers.",
        short_description: "Short bit",
        description: "Long <b>html</b> body",
      },
    },
    {
      kind: "product" as const,
      input: {
        seo_title: "",
        name: "Leather Wallet",
        meta_description: "",
        short_description: "Carry cash <em>safely</em>",
        description: "Fallback long",
      },
    },
    {
      kind: "product" as const,
      input: {
        seo_title: null,
        name: "Cable",
        meta_description: null,
        short_description: null,
        description: "USB-C <span>cable</span>&nbsp;fast",
      },
    },
    {
      kind: "product" as const,
      input: {
        seo_title: "Exact Title",
        name: "Ignored",
        meta_description: "Exact meta description here for preview.",
        short_description: "no",
        description: "no",
      },
    },
    {
      kind: "product" as const,
      input: {
        seo_title: "T",
        name: "N",
        meta_description: "",
        short_description: "",
        description: "",
      },
    },
    {
      kind: "blog" as const,
      input: {
        meta_title: "Guide Meta",
        title: "Guide Title",
        meta_description: "Blog meta description text.",
        excerpt: "Excerpt fallback",
      },
    },
    {
      kind: "blog" as const,
      input: {
        meta_title: "",
        title: "How to choose",
        meta_description: "",
        excerpt: "Use the excerpt when meta is empty.",
      },
    },
    {
      kind: "blog" as const,
      input: {
        meta_title: null,
        title: "Post",
        meta_description: null,
        excerpt: null,
      },
    },
    {
      kind: "blog" as const,
      input: {
        meta_title: "A".repeat(40),
        title: "B",
        meta_description: "C".repeat(140),
        excerpt: "D",
      },
    },
    {
      kind: "blog" as const,
      input: {
        meta_title: "Shipping tips",
        title: "Shipping",
        meta_description: "Fast delivery notes for Lahore and Karachi shoppers.",
        excerpt: "x",
      },
    },
  ];

  for (let i = 0; i < fixtures.length; i++) {
    const f = fixtures[i];
    it(`fixture ${i + 1} ${f.kind} preview === generateMetadata builders`, () => {
      if (f.kind === "product") {
        const expectedTitle = `${f.input.seo_title || f.input.name} | ${SITE_NAME}`;
        const raw =
          f.input.meta_description ||
          f.input.short_description ||
          f.input.description ||
          "";
        const expectedDesc = String(raw)
          .replace(/<[^>]*>/g, " ")
          .replace(/&nbsp;/gi, " ")
          .replace(/\s+/g, " ")
          .trim();
        assert.equal(productSerpTitle(f.input), expectedTitle);
        assert.equal(productSerpDescription(f.input), expectedDesc);
        assert.equal(serpTitle("product", f.input), expectedTitle);
        assert.equal(serpDescription("product", f.input), expectedDesc);
      } else {
        const expectedTitle = `${f.input.meta_title || f.input.title} | ${SITE_NAME} Blog`;
        const expectedDesc = f.input.meta_description || f.input.excerpt || "";
        assert.equal(blogSerpTitle(f.input), expectedTitle);
        assert.equal(blogSerpDescription(f.input), expectedDesc);
        assert.equal(serpTitle("blog", f.input), expectedTitle);
        assert.equal(serpDescription("blog", f.input), expectedDesc);
      }
    });
  }
});

describe("seoAnalysis rules", () => {
  it("flags missing focus keyphrase red", () => {
    const checks = analyzeSeo({
      kind: "product",
      focusKeyword: "",
      seoTitleField: "Phone Case | S&Y",
      metaDescriptionField: "A".repeat(130),
      slug: "phone-case",
      h1: "Phone Case",
      bodyHtml: "word ".repeat(160),
      shortDescription: "short",
      longDescription: "word ".repeat(160),
      otherFocusKeywords: [],
    });
    assert.equal(checks.find((c) => c.id === "focus_set")?.traffic, "red");
  });

  it("overallTraffic is worst-of", () => {
    assert.equal(
      overallTraffic([
        { id: "a", label: "a", traffic: "green", message: "" },
        { id: "b", label: "b", traffic: "orange", message: "" },
      ]),
      "orange"
    );
    assert.equal(
      overallTraffic([
        { id: "a", label: "a", traffic: "orange", message: "" },
        { id: "b", label: "b", traffic: "red", message: "" },
      ]),
      "red"
    );
  });

  it("buildSerpPreview matches product helpers", () => {
    const preview = buildSerpPreview({
      kind: "product",
      focusKeyword: "phone case",
      seoTitleField: "Phone Case PK",
      metaDescriptionField: "Meta here",
      slug: "phone-case",
      h1: "Phone Case",
      bodyHtml: "body",
      shortDescription: "Short",
      longDescription: "Long",
      otherFocusKeywords: [],
    });
    assert.equal(
      preview.title,
      productSerpTitle({ seo_title: "Phone Case PK", name: "Phone Case" })
    );
    assert.equal(
      preview.description,
      productSerpDescription({
        meta_description: "Meta here",
        short_description: "Short",
        description: "Long",
      })
    );
  });

  it("readability returns english note and flesch info", () => {
    const body =
      "<p>" +
      "This is a simple English sentence for testing readability analysis. ".repeat(8) +
      "</p><h2>More</h2><p>" +
      "Another paragraph with enough words to compute a Flesch score reliably today. ".repeat(6) +
      "</p>";
    const r = analyzeReadability(body);
    assert.match(r.englishOnlyNote, /English/);
    assert.equal(typeof fleschReadingEase(body), "number");
  });

  it("detects duplicate focus keyphrase", () => {
    const checks = analyzeSeo({
      kind: "blog",
      focusKeyword: "accessories pakistan",
      seoTitleField: "accessories pakistan guide",
      metaDescriptionField: "accessories pakistan " + "x".repeat(100),
      slug: "accessories-pakistan",
      h1: "accessories pakistan",
      bodyHtml: "<p>accessories pakistan intro</p>" + " word".repeat(320),
      excerpt: "accessories pakistan",
      otherFocusKeywords: ["accessories pakistan"],
    });
    assert.equal(checks.find((c) => c.id === "kw_unique")?.traffic, "red");
  });
});
