import type { MetadataRoute } from "next";
import type { RowDataPacket } from "mysql2/promise";
import pool, { isDatabaseConfigured } from "@/lib/db";
import { SITE_URL } from "@/lib/site";
import {
  SEO_PAGE_PATH,
  overridesFromContentMap,
  parseSeoCategoryIdFromKey,
  parseSeoPageIdFromKey,
  type SeoPageId,
} from "@/lib/seoOverrides";
import { getSiteContentMap } from "@/lib/siteContent";

type SitemapRow = RowDataPacket & {
  id?: number;
  slug: string;
  created_at?: string | Date;
  updated_at?: string | Date;
};

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_URL;
  const now = new Date();

  const staticPages: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/products`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/faq`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/privacy-policy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/refund-policy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/shipping-policy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  let productPages: MetadataRoute.Sitemap = [];
  let blogPages: MetadataRoute.Sitemap = [];
  let categoryPages: MetadataRoute.Sitemap = [];
  let noindexPageIds = new Set<SeoPageId>();
  let noindexCategoryIds = new Set<number>();

  if (isDatabaseConfigured()) {
    try {
      const contentMap = await getSiteContentMap();
      const overrides = overridesFromContentMap(contentMap);
      for (const [key, ov] of overrides) {
        if (!ov.noindex) continue;
        const pageId = parseSeoPageIdFromKey(key);
        if (pageId) noindexPageIds.add(pageId);
        const catId = parseSeoCategoryIdFromKey(key);
        if (catId != null) noindexCategoryIds.add(catId);
      }
    } catch {
      noindexPageIds = new Set();
      noindexCategoryIds = new Set();
    }

    try {
      // Prefer stored slug column; fall back to name-derived slug for older rows
      const [products] = await pool.query<SitemapRow[]>(
        `SELECT
           COALESCE(
             NULLIF(slug, ''),
             LOWER(REPLACE(REPLACE(name, ' ', '-'), '/', ''))
           ) AS slug,
           created_at
         FROM products
         WHERE (active = 1 OR active IS NULL) AND name IS NOT NULL AND name != ''`
      );

      productPages = (Array.isArray(products) ? products : [])
        .filter((p: { slug?: string }) => !!p.slug)
        .map((p: { slug: string; created_at?: string | Date }) => ({
          url: `${baseUrl}/products/${p.slug}`,
          lastModified: p.created_at ? new Date(p.created_at) : now,
          changeFrequency: "weekly" as const,
          priority: 0.8,
        }));
    } catch {
      // Keep static pages if DB is unavailable
    }

    try {
      const [cats] = await pool.query<SitemapRow[]>(
        `SELECT id, slug, updated_at, created_at
         FROM categories
         WHERE active = 1 AND slug IS NOT NULL AND slug != ''`
      );
      categoryPages = (Array.isArray(cats) ? cats : [])
        .filter((c: { slug?: string; id?: number }) => !!c.slug && !noindexCategoryIds.has(Number(c.id)))
        .map((c: { slug: string; updated_at?: string | Date; created_at?: string | Date }) => ({
          url: `${baseUrl}/category/${c.slug}`,
          lastModified: c.updated_at
            ? new Date(c.updated_at)
            : c.created_at
              ? new Date(c.created_at)
              : now,
          changeFrequency: "weekly" as const,
          priority: 0.7,
        }));
    } catch {
      // Keep existing sitemap pages if categories query fails
    }

    try {
      const [posts] = await pool.query<SitemapRow[]>(
        `SELECT slug, created_at
         FROM blog_posts
         WHERE status = 'published' AND active = 1
           AND slug IS NOT NULL AND slug != ''`
      );

      blogPages = (Array.isArray(posts) ? posts : []).map(
        (p: { slug: string; created_at?: string | Date }) => ({
          url: `${baseUrl}/blog/${p.slug}`,
          lastModified: p.created_at ? new Date(p.created_at) : now,
          changeFrequency: "weekly" as const,
          priority: 0.7,
        })
      );
    } catch {
      // Keep static pages if DB is unavailable
    }
  }

  const filteredStatic = staticPages.filter((entry) => {
    for (const pageId of noindexPageIds) {
      const path = SEO_PAGE_PATH[pageId];
      const full = path === "/" ? baseUrl : `${baseUrl}${path}`;
      if (entry.url === full) return false;
    }
    return true;
  });

  return [...filteredStatic, ...categoryPages, ...productPages, ...blogPages];
}
