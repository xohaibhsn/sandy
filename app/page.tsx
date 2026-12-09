import type { Metadata } from "next";
import { connection } from "next/server";
import pool, { isDatabaseConfigured } from "@/lib/db";
import HomeClient from "./HomeClient";
import BreadcrumbSchema from "@/components/BreadcrumbSchema";
import { SiteContentProvider } from "@/hooks/SiteContentProvider";
import { getSiteContentMap } from "@/lib/siteContent";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import {
  applyHomeOgImage,
  overrideFromContentMap,
  seoPageKey,
} from "@/lib/seoOverrides";

export const dynamic = "force-dynamic";
export const revalidate = 0;

async function getHomeContent(): Promise<Record<string, string>> {
  await connection();
  if (!isDatabaseConfigured()) return {};
  try {
    const [rows] = await pool.query(
      `SELECT content_key, content_value
       FROM site_content
       WHERE page_name = 'home'
          OR content_key IN (
            'home_meta_title',
            'home_meta_description',
            'home_top_hero_title',
            'home_top_hero_subtitle',
            'home_hero_title',
            'home_hero_subtitle',
            'home_tagline'
          )`
    );
    const result: Record<string, string> = {};
    for (const r of rows as Array<{ content_key: string; content_value: string | null }>) result[r.content_key] = r.content_value || "";
    return result;
  } catch {
    return {};
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const content = await getHomeContent();
  const metaTitle =
    content.home_meta_title?.trim() ||
    `${SITE_NAME} — Quality products, delivered across Pakistan`;
  const metaDesc =
    content.home_meta_description?.trim() ||
    "Handpicked quality, authentic products, fast delivery. Shop accessories, gadgets and everyday essentials at S&Y.";

  const base: Metadata = {
    title: { absolute: metaTitle },
    description: metaDesc,
    alternates: {
      canonical: SITE_URL,
    },
    openGraph: {
      title: metaTitle,
      description: metaDesc,
      url: SITE_URL,
      siteName: SITE_NAME,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: metaTitle,
      description: metaDesc,
    },
  };
  // Home title/description stay on home_meta_*; seo_page_home may only add og_image (+ focus).
  const map = await getSiteContentMap();
  const homeSeo = overrideFromContentMap(map, seoPageKey("home"));
  return applyHomeOgImage(base, homeSeo);
}

export default async function HomePage() {
  const content = await getHomeContent();
  const map = await getSiteContentMap();

  return (
    <SiteContentProvider initialContent={map}>
      <BreadcrumbSchema
        items={[{ name: "Home", url: SITE_URL }]}
      />
      <HomeClient
        topHeroTitle={
          content.home_top_hero_title?.trim() || "S&Y — Quality products, delivered across Pakistan"
        }
        topHeroSubtitle={
          content.home_top_hero_subtitle?.trim() ||
          "Handpicked quality, authentic products, fast delivery."
        }
        heroTitle={
          content.home_hero_title?.trim() || "Quality products, delivered across Pakistan"
        }
        heroSubtitle={
          content.home_hero_subtitle?.trim() ||
          "S&Y is your Pakistani online store for accessories, gadgets and everyday essentials."
        }
      />
    </SiteContentProvider>
  );
}
