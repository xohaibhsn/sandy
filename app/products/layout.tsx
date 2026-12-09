import type { Metadata } from "next";
import { SiteContentProvider } from "@/hooks/SiteContentProvider";
import { getSiteContentMap } from "@/lib/siteContent";
import { applyPageSeoOverride, overrideFromContentMap, seoPageKey } from "@/lib/seoOverrides";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const map = await getSiteContentMap();
  const override = overrideFromContentMap(map, seoPageKey("products"));
  return applyPageSeoOverride("products", override);
}

export default async function ProductsLayout({ children }: { children: React.ReactNode }) {
  const map = await getSiteContentMap();
  return <SiteContentProvider initialContent={map}>{children}</SiteContentProvider>;
}
