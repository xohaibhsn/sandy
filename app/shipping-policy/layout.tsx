import type { Metadata } from "next";
import { SiteContentProvider } from "@/hooks/SiteContentProvider";
import { getSiteContentMap } from "@/lib/siteContent";
import { applyPageSeoOverride, overrideFromContentMap, seoPageKey } from "@/lib/seoOverrides";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const DEFAULT_METADATA: Metadata = {
  title: `Shipping Policy — ${SITE_NAME}`,
  description: `${SITE_NAME} Shipping & Delivery Policy: delivery across Pakistan, delivery charges, delivery times, order tracking and Cash on Delivery.`,
  robots: { index: true, follow: true },
  alternates: { canonical: `${SITE_URL}/shipping-policy` },
  openGraph: {
    title: `Shipping Policy — ${SITE_NAME}`,
    url: `${SITE_URL}/shipping-policy`,
    siteName: SITE_NAME,
    type: "website",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const map = await getSiteContentMap();
  const override = overrideFromContentMap(map, seoPageKey("shipping"));
  if (!override) return DEFAULT_METADATA;
  return applyPageSeoOverride("shipping", override);
}

export default async function Layout({ children }: { children: React.ReactNode }) {
  const map = await getSiteContentMap();
  return <SiteContentProvider initialContent={map}>{children}</SiteContentProvider>;
}
