import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BlogPostClient from "./BlogPostClient";
import pool from "../../../lib/db";
import BreadcrumbSchema from "@/components/BreadcrumbSchema";
import JsonLd from "@/components/JsonLd";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { blogSerpDescription, blogSerpTitle } from "@/lib/seoMetadata";

interface Post {
  id: number; title: string; slug: string; content: string; excerpt: string;
  category: string; emoji: string; badge: string; badgeText: string;
  featured_image: string; meta_title: string; meta_description: string;
  created_at: string; updated_at?: string | null; canonical_url: string | null;
  faqs: Array<{question:string;answer:string}> | string | null;
}

async function getPost(slug: string): Promise<Post | null> {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM blog_posts WHERE slug = ? AND status = "published" AND active = 1 LIMIT 1',
      [slug]
    );
    return (rows as Post[])[0] || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) {
    return {
      title: `Page Not Found — ${SITE_NAME}`,
      robots: { index: false, follow: false },
    };
  }

  const title = blogSerpTitle(post);
  const description = blogSerpDescription(post);
  const canonical = post.canonical_url || `${SITE_URL}/blog/${slug}`;

  return {
    title,
    description,
    keywords: "",
    alternates: { canonical },
    openGraph: {
      title, description,
      url: canonical,
      siteName: SITE_NAME,
      type: "article",
      publishedTime: post.created_at,
      images: post.featured_image ? [{ url: post.featured_image, width: 1200, height: 630 }] : [],
    },
    twitter: { card: "summary_large_image", title, description, images: post.featured_image ? [post.featured_image] : [] },
  };
}

export default async function BlogSlugPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();

  const canonical = post.canonical_url || `${SITE_URL}/blog/${slug}`;
  const faqsArr = post.faqs
    ? (typeof post.faqs === "string" ? JSON.parse(post.faqs) : post.faqs) as Array<{question:string;answer:string}>
    : [];

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt || post.meta_description || "",
    image: post.featured_image || "",
    datePublished: post.created_at,
    dateModified: post.updated_at || post.created_at,
    author: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/logo.png`,
      },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
  };

  const faqLd =
    faqsArr.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqsArr.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: f.answer },
          })),
        }
      : null;

  return (
    <>
      <BreadcrumbSchema
        items={[
          { name: "Home", url: SITE_URL },
          { name: "Blog", url: `${SITE_URL}/blog` },
          { name: post.title, url: canonical },
        ]}
      />
      <JsonLd data={articleLd} />
      <JsonLd data={faqLd} />
      <BlogPostClient post={post as Parameters<typeof BlogPostClient>[0]["post"]} />
    </>
  );
}
