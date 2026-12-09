/**
 * CMS-SEO-P2 — page/category SEO overrides validator, defaults, SERP helpers, SA/internal.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { installTsResolveHook } from "./orders-test-support.mjs";

installTsResolveHook();

const {
  applyCategorySeoOverride,
  applyHomeOgImage,
  applyPageSeoOverride,
  defaultAboutMetadata,
  defaultBlogMetadata,
  defaultContactMetadata,
  defaultFaqMetadata,
  defaultPrivacyMetadata,
  defaultProductsMetadata,
  defaultRefundMetadata,
  defaultShippingMetadata,
  defaultTermsMetadata,
  parseSeoOverride,
  seoCategoryKey,
  seoPageKey,
  validateSeoOverrideSetting,
  absoluteOgImageUrl,
} = await import("../lib/seoOverrides.ts");

const {
  categorySerpDescription,
  categorySerpTitle,
  pageSerpDescription,
  pageSerpTitle,
} = await import("../lib/seoMetadata.ts");

const { isSuperAdminOnlySiteContentKey } = await import("../lib/adminPermissions.ts");
const { filterSiteContentForPublic, isInternalSiteContentKey } = await import(
  "../lib/siteContentVisibility.ts"
);
const { SITE_NAME, SITE_URL } = await import("../lib/site.ts");

describe("seoOverrides validator", () => {
  it("accepts a valid page override", () => {
    const r = validateSeoOverrideSetting(seoPageKey("about"), {
      title: "About S&Y Store",
      description: "A short meta description for about.",
      focus: "online store",
      og_image: "https://res.cloudinary.com/demo/image/upload/x.jpg",
      noindex: true,
    });
    assert.equal(r.ok, true);
    if (r.ok) {
      const parsed = JSON.parse(r.value);
      assert.equal(parsed.title, "About S&Y Store");
      assert.equal(parsed.noindex, true);
    }
  });

  it("accepts empty string as clear", () => {
    const r = validateSeoOverrideSetting(seoPageKey("faq"), "");
    assert.equal(r.ok, true);
    if (r.ok) assert.equal(r.value, "");
  });

  it("rejects title length and HTML", () => {
    assert.equal(validateSeoOverrideSetting(seoPageKey("about"), { title: "" }).ok, true);
    assert.equal(
      validateSeoOverrideSetting(seoPageKey("about"), { title: "x".repeat(71) }).ok,
      false
    );
    assert.equal(
      validateSeoOverrideSetting(seoPageKey("about"), { title: "Hello <b>x</b>" }).ok,
      false
    );
    assert.equal(
      validateSeoOverrideSetting(seoPageKey("about"), { title: "Bad\u0000title" }).ok,
      false
    );
  });

  it("rejects description length/HTML and focus length", () => {
    assert.equal(
      validateSeoOverrideSetting(seoPageKey("about"), { description: "x".repeat(201) }).ok,
      false
    );
    assert.equal(
      validateSeoOverrideSetting(seoPageKey("about"), { description: "a <p>b</p>" }).ok,
      false
    );
    assert.equal(
      validateSeoOverrideSetting(seoPageKey("about"), { focus: "x".repeat(61) }).ok,
      false
    );
  });

  it("rejects unknown fields and bad JSON", () => {
    assert.equal(
      validateSeoOverrideSetting(seoPageKey("about"), { title: "Ok", canonical: "/x" }).ok,
      false
    );
    assert.equal(validateSeoOverrideSetting(seoPageKey("about"), "{not-json").ok, false);
    assert.equal(validateSeoOverrideSetting(seoPageKey("about"), [1, 2]).ok, false);
  });

  it("rejects bad og_image hosts and paths", () => {
    const bad = [
      "http://sandy.com.pk/x.jpg",
      "javascript:alert(1)",
      "data:text/html,x",
      "//evil.com/x",
      "/ok/../secret",
      "https://evil.com/x.jpg",
      "ftp://sandy.com.pk/x",
    ];
    for (const og_image of bad) {
      const r = validateSeoOverrideSetting(seoPageKey("about"), { og_image });
      assert.equal(r.ok, false, og_image);
    }
    assert.equal(
      validateSeoOverrideSetting(seoPageKey("about"), {
        og_image: "https://sandy.com.pk/og.jpg",
      }).ok,
      true
    );
    assert.equal(
      validateSeoOverrideSetting(seoPageKey("about"), { og_image: "/images/og.jpg" }).ok,
      true
    );
  });

  it("rejects noindex on home and title/description on seo_page_home", () => {
    assert.equal(
      validateSeoOverrideSetting(seoPageKey("home"), { noindex: true }).ok,
      false
    );
    assert.equal(
      validateSeoOverrideSetting(seoPageKey("home"), { title: "Home title" }).ok,
      false
    );
    assert.equal(
      validateSeoOverrideSetting(seoPageKey("home"), { description: "Home desc" }).ok,
      false
    );
    assert.equal(
      validateSeoOverrideSetting(seoPageKey("home"), {
        focus: "sandy",
        og_image: "https://res.cloudinary.com/demo/image/upload/h.jpg",
      }).ok,
      true
    );
  });

  it("accepts category keys", () => {
    const r = validateSeoOverrideSetting(seoCategoryKey(12), {
      title: "Accessories SEO",
      description: "Shop accessories",
    });
    assert.equal(r.ok, true);
  });
});

describe("seoOverrides parse / defaults", () => {
  it("treats absent empty invalid as not set", () => {
    assert.equal(parseSeoOverride(null), null);
    assert.equal(parseSeoOverride(""), null);
    assert.equal(parseSeoOverride("{}"), null);
    assert.equal(parseSeoOverride('{"title":"","description":""}'), null);
    assert.equal(parseSeoOverride("{bad"), null);
    assert.equal(parseSeoOverride('{"title":"Hello"}')?.title, "Hello");
  });

  it("default page metadata deep-equals today's static objects", () => {
    assert.deepEqual(defaultAboutMetadata(), {
      title: `About Us — ${SITE_NAME}`,
      description:
        "S&Y is a Pakistani online store based in Lahore. Quality products, honest prices, and delivery you can rely on.",
      alternates: { canonical: `${SITE_URL}/about` },
      openGraph: {
        title: `About Us — ${SITE_NAME}`,
        description:
          "A Pakistani online store for accessories, gadgets and everyday products.",
        url: `${SITE_URL}/about`,
        siteName: SITE_NAME,
        type: "website",
      },
    });
    assert.deepEqual(defaultContactMetadata(), {
      title: `Contact Us — ${SITE_NAME}`,
      description:
        "Get in touch with S&Y. WhatsApp support, email, and contact form available. We reply within 24 hours.",
      alternates: { canonical: `${SITE_URL}/contact` },
      openGraph: {
        title: `Contact ${SITE_NAME}`,
        description: "WhatsApp, email and form support available.",
        url: `${SITE_URL}/contact`,
        siteName: SITE_NAME,
        type: "website",
      },
    });
    assert.deepEqual(defaultFaqMetadata().title, `FAQ — ${SITE_NAME}`);
    assert.deepEqual(defaultProductsMetadata().title, `Products — ${SITE_NAME}`);
    assert.deepEqual(defaultBlogMetadata().title, `Blog — ${SITE_NAME}`);
    assert.deepEqual((defaultTermsMetadata().robots as { index: boolean }).index, true);
    assert.deepEqual((defaultPrivacyMetadata().robots as { index: boolean }).index, true);
    assert.deepEqual((defaultRefundMetadata().robots as { index: boolean }).index, true);
    assert.deepEqual((defaultShippingMetadata().robots as { index: boolean }).index, true);
  });

  it("applyPageSeoOverride returns defaults when null", () => {
    assert.deepEqual(applyPageSeoOverride("about", null), defaultAboutMetadata());
    assert.deepEqual(applyPageSeoOverride("faq", null), defaultFaqMetadata());
  });

  it("applies title suffix, description, og/twitter, noindex; keeps canonical", () => {
    const meta = applyPageSeoOverride("about", {
      title: "Our Story",
      description: "New about description for SERP.",
      og_image: "/og-about.jpg",
      noindex: true,
    });
    assert.equal(meta.title, `Our Story — ${SITE_NAME}`);
    assert.equal(meta.description, "New about description for SERP.");
    assert.deepEqual(meta.alternates, { canonical: `${SITE_URL}/about` });
    assert.equal((meta.openGraph as { title?: string }).title, `Our Story — ${SITE_NAME}`);
    assert.equal(
      (meta.openGraph as { description?: string }).description,
      "New about description for SERP."
    );
    assert.equal(
      (meta.openGraph as { images?: Array<{ url: string }> }).images?.[0]?.url,
      `${SITE_URL}/og-about.jpg`
    );
    assert.deepEqual(meta.robots, { index: false, follow: true });
    assert.equal((meta.twitter as { title?: string }).title, `Our Story — ${SITE_NAME}`);
  });

  it("category override uses pipe separator and absolute og", () => {
    const meta = applyCategorySeoOverride(
      { name: "Accessories", slug: "accessories", description: "" },
      {
        title: "Cool Accessories",
        description: "Buy accessories",
        og_image: "https://sandy.com.pk/a.jpg",
      }
    );
    assert.equal(meta.title, `Cool Accessories | ${SITE_NAME}`);
    assert.equal(meta.description, "Buy accessories");
    assert.deepEqual(meta.alternates, {
      canonical: `${SITE_URL}/category/accessories`,
    });
  });

  it("home og_image only via applyHomeOgImage", () => {
    const base = {
      title: { absolute: "Home" },
      description: "Desc",
      openGraph: { title: "Home", description: "Desc" },
      twitter: { card: "summary_large_image" as const, title: "Home", description: "Desc" },
    };
    const next = applyHomeOgImage(base, { og_image: "/home-og.jpg", focus: "x" });
    assert.equal(
      (next.openGraph as { images?: Array<{ url: string }> }).images?.[0]?.url,
      `${SITE_URL}/home-og.jpg`
    );
    assert.deepEqual(applyHomeOgImage(base, null), base);
  });

  it("absoluteOgImageUrl prefixes internal paths", () => {
    assert.equal(absoluteOgImageUrl("/x.jpg"), `${SITE_URL}/x.jpg`);
    assert.equal(absoluteOgImageUrl("https://sandy.com.pk/x.jpg"), "https://sandy.com.pk/x.jpg");
  });
});

describe("seoMetadata page/category SERP helpers", () => {
  it("pageSerpTitle/Description match storefront", () => {
    assert.equal(
      pageSerpTitle({
        pageId: "about",
        title: "Our Story",
        defaultDescription: "d",
      }),
      `Our Story — ${SITE_NAME}`
    );
    assert.equal(
      pageSerpTitle({
        pageId: "about",
        title: "",
        defaultDescription: "d",
      }),
      `About Us — ${SITE_NAME}`
    );
    assert.equal(
      pageSerpDescription({
        pageId: "about",
        description: "Custom",
        defaultDescription: "Default about",
      }),
      "Custom"
    );
    assert.equal(
      pageSerpDescription({
        pageId: "about",
        description: "",
        defaultDescription: "Default about",
      }),
      "Default about"
    );
  });

  it("categorySerpTitle/Description match storefront", () => {
    assert.equal(
      categorySerpTitle({ name: "Accessories", title: "A1" }),
      `A1 | ${SITE_NAME}`
    );
    assert.equal(
      categorySerpDescription({
        name: "Accessories",
        description: "",
        categoryDescription: "",
      }),
      `Shop Accessories at ${SITE_NAME}. Quality products delivered across Pakistan.`
    );
  });
});

describe("seo_* permissions and visibility", () => {
  it("seo keys are SA-only and internal", () => {
    assert.equal(isSuperAdminOnlySiteContentKey(seoPageKey("about")), true);
    assert.equal(isSuperAdminOnlySiteContentKey(seoCategoryKey(3)), true);
    assert.equal(isInternalSiteContentKey(seoPageKey("faq")), true);
    assert.equal(isInternalSiteContentKey(seoCategoryKey(9)), true);
    const anon = filterSiteContentForPublic(
      {
        site_title: "S&Y",
        [seoPageKey("about")]: '{"title":"X"}',
        [seoCategoryKey(1)]: '{"title":"Y"}',
        theme_preset: "default",
      },
      { isStaff: false }
    );
    assert.equal("site_title" in anon, true);
    assert.equal(seoPageKey("about") in anon, false);
    assert.equal(seoCategoryKey(1) in anon, false);
    assert.equal("theme_preset" in anon, false);
  });
});
