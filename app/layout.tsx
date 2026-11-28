import type { Metadata } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import "./globals.css";
import { CartProvider } from "./lib/cartContext";
import WhatsAppButton from "@/components/WhatsAppButton";
import JsonLd from "@/components/JsonLd";
import { DarkModeProvider } from "@/components/ThemeToggle";
import { getContactConfig } from "@/lib/contact-config";
import { PHONE_DISPLAY, SITE_NAME, SITE_URL } from "@/lib/site";
import {
  COLOR_SCHEME_COOKIE,
  buildBrandTokens,
  buildDarkTokens,
  darkCss,
  normalizeDarkMode,
  parseColorSchemeCookie,
  themeCss,
} from "@/lib/theme";

const inter = localFont({
  src: "./fonts/Inter-Variable-Latin.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
});

const jakarta = localFont({
  src: "./fonts/PlusJakartaSans-Variable-Latin.woff2",
  weight: "200 800",
  variable: "--font-jakarta",
  display: "swap",
});

/** Logo text fallback only — do not use elsewhere */
const cinzel = localFont({
  src: "./fonts/Cinzel-Variable-Latin.woff2",
  weight: "400 900",
  variable: "--font-cinzel",
  display: "swap",
});

async function getSiteSettings(): Promise<Record<string, string>> {
  try {
    const { default: pool, isDatabaseConfigured } = await import("../lib/db");
    if (!isDatabaseConfigured()) return {};
    // Fetch settings page + asset keys explicitly (never mix keys)
    const [rows] = await pool.query(
      `SELECT content_key, content_value FROM site_content
       WHERE page_name = 'settings'
          OR content_key IN (
            'favicon_url',
            'og_default_image',
            'whatsapp_icon_url',
            'site_logo_url',
            'theme_preset',
            'theme_brand_hex',
            'theme_dark_mode'
          )`
    );
    const result: Record<string, string> = {};
    for (const r of rows as Array<{ content_key: string; content_value: string | null }>) result[r.content_key] = r.content_value || "";
    return result;
  } catch {
    return {};
  }
}

function withCacheBust(url: string): string {
  const raw = (url || "").trim();
  if (!raw) return raw;
  if (!raw.startsWith("http") && !raw.startsWith("/")) return raw;
  const base = raw.split("#")[0];
  if (/[?&]v=/.test(base)) {
    return base.replace(/([?&])v=[^&]*/, `$1v=${Date.now()}`);
  }
  return `${base}${base.includes("?") ? "&" : "?"}v=${Date.now()}`;
}

/** Cloudinary on-the-fly resize — browsers need small PNGs, not 200KB originals */
function faviconSizeUrl(url: string, size: number): string {
  const clean = (url || "").trim().split("?")[0];
  if (!clean) return "/api/favicon";
  if (clean.includes("res.cloudinary.com") && clean.includes("/upload/")) {
    return withCacheBust(
      clean.replace("/upload/", `/upload/c_fit,w_${size},h_${size},f_png,q_auto/`)
    );
  }
  return withCacheBust(clean);
}

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const title = settings.site_title || SITE_NAME;
  const tagline = settings.site_tagline || "Quality products, delivered across Pakistan";

  // EACH KEY SEPARATE — never reuse across roles
  const faviconUrl = (settings.favicon_url || "").trim();
  const ogImageUrl = (settings.og_default_image || "").trim();

  const icon32 = faviconUrl ? faviconSizeUrl(faviconUrl, 32) : "/api/favicon";
  const icon48 = faviconUrl ? faviconSizeUrl(faviconUrl, 48) : "/api/favicon";
  const icon180 = faviconUrl ? faviconSizeUrl(faviconUrl, 180) : "/api/favicon";
  const ogFinal = ogImageUrl
    ? withCacheBust(ogImageUrl)
    : `${SITE_URL}/og-default.jpg`;

  const description =
    settings.site_meta_description ||
    "S&Y — a Pakistani online store for accessories, gadgets and everyday products. Handpicked quality, authentic products, fast delivery across Pakistan.";
  const keywords =
    settings.site_keywords ||
    "S&Y, online store Pakistan, accessories Pakistan, gadgets, buy online Lahore, sandy.com.pk";

  return {
    title: `${title} — ${tagline}`,
    description,
    keywords,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
      },
    },
    alternates: {
      canonical: SITE_URL,
    },
    authors: [{ name: title }],
    icons: {
      icon: [
        { url: icon32, sizes: "32x32", type: "image/png" },
        { url: icon48, sizes: "48x48", type: "image/png" },
        { url: icon180, sizes: "180x180", type: "image/png" },
      ],
      apple: [{ url: icon180, sizes: "180x180", type: "image/png" }],
      shortcut: icon48,
    },
    openGraph: {
      title: `${title} — ${tagline}`,
      description,
      url: SITE_URL,
      siteName: title,
      type: "website",
      images: [{ url: ogFinal, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} — ${tagline}`,
      description,
      images: [ogFinal],
    },
    metadataBase: new URL(SITE_URL),
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const settings = await getSiteSettings();
  const contact = await getContactConfig();
  const logoUrl = settings.site_logo_url || `${SITE_URL}/logo.png`;
  const organizationLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: settings.site_title || SITE_NAME,
    url: SITE_URL,
    logo: logoUrl,
    contactPoint: {
      "@type": "ContactPoint",
      telephone: contact.phone || PHONE_DISPLAY,
      email: contact.email,
      contactType: "customer service",
      availableLanguage: "English",
    },
    sameAs: contact.telegramUrl ? [contact.telegramUrl] : [],
  };
  const themeBuilt = buildBrandTokens(settings.theme_preset, settings.theme_brand_hex);
  const themeOverride = themeBuilt.tokens ? themeCss(themeBuilt.tokens) : null;
  const darkMode = normalizeDarkMode(settings.theme_dark_mode);
  let colorScheme: "light" | "dark" | null = null;
  if (darkMode === "auto") {
    // Cookie mode (Phase 0: all storefront routes are ƒ). Only read when auto.
    const jar = await cookies();
    colorScheme = parseColorSchemeCookie(jar.get(COLOR_SCHEME_COOKIE)?.value);
  }
  const darkTokens = darkMode === "auto" ? buildDarkTokens(themeBuilt.tokens) : null;
  const darkOverride = darkTokens ? darkCss(darkTokens, "cookie") : null;

  return (
    <html
      lang="en"
      className={`${inter.variable} ${jakarta.variable} ${cinzel.variable} h-full antialiased`}
      {...(darkMode === "auto" ? { "data-dark": "auto" as const } : {})}
      {...(colorScheme ? { "data-theme": colorScheme } : {})}
    >
      <head>
        {themeOverride ? (
          <style id="sandy-theme" dangerouslySetInnerHTML={{ __html: themeOverride }} />
        ) : null}
        {darkOverride ? (
          <style id="sandy-dark" dangerouslySetInnerHTML={{ __html: darkOverride }} />
        ) : null}
      </head>
      <body className="min-h-full flex flex-col">
        <JsonLd data={organizationLd} />
        <DarkModeProvider darkMode={darkMode} initialScheme={colorScheme}>
          <CartProvider>{children}</CartProvider>
        </DarkModeProvider>
        <WhatsAppButton />
      </body>
    </html>
  );
}
