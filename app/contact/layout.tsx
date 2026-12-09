import type { Metadata } from "next";
import BreadcrumbSchema from "@/components/BreadcrumbSchema";
import { SiteContentProvider } from "@/hooks/SiteContentProvider";
import { getSiteContentMap } from "@/lib/siteContent";
import { applyPageSeoOverride, overrideFromContentMap, seoPageKey } from "@/lib/seoOverrides";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const map = await getSiteContentMap();
  const override = overrideFromContentMap(map, seoPageKey("contact"));
  return applyPageSeoOverride("contact", override);
}

export default async function Layout({ children }: { children: React.ReactNode }) {
  const map = await getSiteContentMap();
  return (
    <SiteContentProvider initialContent={map}>
      <BreadcrumbSchema
        items={[
          { name: "Home", url: SITE_URL },
          { name: "Contact", url: `${SITE_URL}/contact` },
        ]}
      />
      {children}
    </SiteContentProvider>
  );
}
