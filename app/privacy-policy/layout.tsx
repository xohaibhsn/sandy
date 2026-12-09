import type { Metadata } from "next";
import { SiteContentProvider } from "@/hooks/SiteContentProvider";
import { getSiteContentMap } from "@/lib/siteContent";
import { applyPageSeoOverride, overrideFromContentMap, seoPageKey } from "@/lib/seoOverrides";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const map = await getSiteContentMap();
  const override = overrideFromContentMap(map, seoPageKey("privacy"));
  return applyPageSeoOverride("privacy", override);
}

export default async function Layout({ children }: { children: React.ReactNode }) {
  const map = await getSiteContentMap();
  return <SiteContentProvider initialContent={map}>{children}</SiteContentProvider>;
}
