"use client";
import { useState } from "react";
import Link from "next/link";
import xss from "xss";
import { fixContentLinkRels } from "@/lib/seoLinks";
import Navbar from "@/components/Navbar";
import SiteFooter from "@/components/SiteFooter";
import SmartImage from "@/components/SmartImage";
import { cmsText, useSiteContent } from "@/hooks/useSiteContent";

// Allowed HTML tags from TipTap editor output
const xssOptions = {
  whiteList: {
    h1: [], h2: [], h3: [], h4: [],
    p: ["style", "class"],
    strong: [], em: [], u: [], s: [], b: [], i: [],
    ul: [], ol: [], li: [],
    blockquote: [],
    a: ["href", "target", "rel"],
    img: ["src", "alt", "width", "height", "class"],
    br: [], hr: [],
    span: ["style", "class"],
    div: ["style", "class"],
    pre: [], code: [],
  } as Record<string, string[]>,
  stripIgnoreTag: true,
  stripIgnoreTagBody: ["script", "style", "iframe", "object", "embed"],
};

interface Post {
  id: number; title: string; slug: string; content: string; excerpt: string;
  category: string; emoji: string; badge: string; badgeText: string;
  featured_image: string; meta_title: string; meta_description: string;
  created_at: string; canonical_url: string | null;
  faqs: Array<{question:string;answer:string}> | null;
}

export default function BlogPostClient({ post }: { post: Post | null }) {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const sc = useSiteContent();

  const dateStr = post?.created_at
    ? new Date(post.created_at).toLocaleDateString("en-GB", { day:"numeric", month:"long", year:"numeric" })
    : "";

  const faqs = post?.faqs
    ? (typeof post.faqs === "string" ? JSON.parse(post.faqs) : post.faqs) as Array<{question:string;answer:string}>
    : [];

  return (
    <>
      <style>{`
*,*::before,*::after{margin:0;padding:0;box-sizing:border-box;}
        body{background:var(--bg);color:var(--ink);font-family:var(--font-body);}

        nav{position:fixed;top:0;left:0;right:0;z-index:100;padding:18px 60px;display:flex;align-items:center;justify-content:space-between;background:var(--bg);border-bottom:1px solid var(--line);box-shadow:0 1px 4px rgba(var(--black-rgb), 0.06);}
        .nav-logo { font-family:var(--font-logo); font-size:20px; font-weight:800; color:var(--ink); text-decoration:none; letter-spacing:2px; }
        .nav-links{display:flex;gap:28px;list-style:none;}
        .nav-links a{color:var(--ink);text-decoration:none;font-size:13px;font-weight:500;letter-spacing:1px;text-transform:uppercase;transition:color 0.2s;}
        .nav-links a:hover{color:var(--brand-ink);}
        .nav-cta{background:var(--brand) !important;color:var(--inverse-fg) !important;padding:9px 22px !important;border-radius:30px !important;font-weight:600 !important;}

        .wrap{padding:110px 24px 80px;max-width:780px;margin:0 auto;}

        .breadcrumb{font-size:12px;color:var(--muted-2);margin-bottom:16px;display:flex;gap:8px;align-items:center;}
        .breadcrumb a{color:var(--muted);text-decoration:none;transition:color 0.2s;}
        .breadcrumb a:hover{color:var(--brand-ink);}
        .breadcrumb span{color:var(--line-3);}

        .back{color:var(--muted);text-decoration:none;font-size:13px;display:inline-flex;align-items:center;gap:5px;margin-bottom:24px;transition:color 0.2s;}
        .back:hover{color:var(--brand-ink);}

        .post-badge{display:inline-block;background:var(--brand);color:var(--inverse-fg);font-size:11px;font-weight:700;padding:4px 14px;border-radius:20px;letter-spacing:1px;text-transform:uppercase;margin-bottom:14px;}

        .post-title{font-family:var(--font-display);font-size:clamp(1.5rem,2.5vw,2rem);font-weight:700;color:var(--ink);line-height:1.25;margin-bottom:16px;}

        .post-meta{color:var(--muted-2);font-size:13px;margin-bottom:28px;display:flex;gap:18px;flex-wrap:wrap;}

        .featured-img{width:100%;max-height:420px;object-fit:cover;border-radius:14px;margin-bottom:36px;border:1px solid var(--line);box-shadow:0 4px 16px rgba(var(--black-rgb), 0.08);}

        .post-excerpt{font-size:16px;color:var(--text-4);line-height:1.8;margin-bottom:32px;padding-bottom:24px;border-bottom:1px solid var(--line);font-style:italic;}

        .post-content{font-size:15px;color:var(--text-2);line-height:1.9;}
        .post-content h1{font-family:var(--font-display);font-size:2rem;font-weight:700;color:var(--ink);margin:1.5rem 0 1rem;}
        .post-content h2{font-family:var(--font-display);font-size:1.75rem;font-weight:700;color:var(--ink);margin:1.5rem 0 1rem;padding-bottom:8px;border-bottom:1px solid var(--line);}
        .post-content h3{font-family:var(--font-display);font-size:1.4rem;font-weight:600;color:var(--brand-ink);margin:1.25rem 0 0.75rem;}
        .post-content h4{font-size:1.1rem;font-weight:600;color:var(--ink);margin:1rem 0 0.5rem;}
        .post-content p{margin:0 0 1rem;line-height:1.85;}
        .post-content ul{list-style:disc;padding-left:1.5rem;margin:1rem 0;}
        .post-content ol{list-style:decimal;padding-left:1.5rem;margin:1rem 0;}
        .post-content li{margin:0.4rem 0;color:var(--text-2);}
        .post-content blockquote{border-left:4px solid var(--brand);padding:1rem 1.5rem;background:var(--brand-50);margin:1.5rem 0;color:var(--text-3);font-style:italic;border-radius:0 8px 8px 0;}
        .post-content a{color:var(--brand-ink);text-decoration:underline;}
        .post-content strong{font-weight:700;color:var(--ink);}
        .post-content u{text-decoration:underline;}
        .post-content s{text-decoration:line-through;color:var(--muted-2);}
        .post-content img{max-width:100%;border-radius:10px;margin:1.5rem 0;display:block;}
        .post-content hr{border:none;border-top:2px solid var(--line);margin:2rem 0;}
        .post-content pre{background:var(--surface-2);border:1px solid var(--line);border-radius:8px;padding:16px;overflow-x:auto;font-size:14px;}

        .cta-box{margin-top:48px;background:var(--inverse-bg);border-radius:16px;padding:36px;text-align:center;}
        .cta-title{font-family:var(--font-display);font-size:20px;font-weight:700;color:var(--inverse-fg);margin-bottom:10px;}
        .cta-sub{color:rgba(var(--white-rgb), 0.65);font-size:14px;margin-bottom:22px;}
        .btn-primary{background:var(--brand);color:var(--inverse-fg);padding:13px 30px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;display:inline-block;transition:all 0.2s;}
        .btn-primary:hover{background:var(--brand-dark);transform:translateY(-1px);}

        .faq-section{margin-top:44px;}
        .faq-title{font-family:var(--font-display);font-size:20px;font-weight:700;color:var(--ink);margin-bottom:20px;padding-bottom:12px;border-bottom:1px solid var(--line);}
        .faq-item{border:1px solid var(--line);border-radius:10px;margin-bottom:10px;overflow:hidden;transition:border-color 0.2s;background:var(--bg);}
        .faq-item.open{border-color:var(--brand-ink);}
        .faq-q{display:flex;justify-content:space-between;align-items:center;padding:16px 20px;cursor:pointer;background:var(--surface-3);transition:background 0.2s;}
        .faq-q:hover{background:var(--brand-50);}
        .faq-item.open .faq-q{background:var(--brand-50);}
        .faq-q-text{font-size:15px;font-weight:600;color:var(--ink);flex:1;}
        .faq-chevron{font-size:13px;color:var(--brand-ink);transition:transform 0.25s;flex-shrink:0;}
        .faq-item.open .faq-chevron{transform:rotate(180deg);}
        .faq-a{max-height:0;overflow:hidden;transition:max-height 0.3s ease,padding 0.3s;}
        .faq-item.open .faq-a{max-height:400px;padding:0 20px 16px;}
        .faq-a-text{font-size:14px;color:var(--text-4);line-height:1.8;padding-top:12px;border-top:1px solid var(--line-2);}

        .loading-state{text-align:center;padding:80px 24px;color:var(--muted-2);}
        .loading-state a{color:var(--brand-ink);}

        footer{background:var(--inverse-bg);padding:50px 60px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:20px;margin-top:80px;}
        .footer-logo { font-family:var(--font-display); font-size:16px; font-weight:800; color:var(--inverse-fg); }
        .footer-links{display:flex;gap:24px;list-style:none;flex-wrap:wrap;}
        .footer-links a{color:rgba(var(--white-rgb), 0.6);text-decoration:none;font-size:13px;transition:color 0.2s;}
        .footer-links a:hover{color:var(--inverse-fg);}
        .footer-copy{font-size:12px;color:rgba(var(--white-rgb), 0.4);}

        @media(max-width:768px){
          nav{padding:16px 24px;}
          .nav-links{display:none;}
          .wrap{padding:90px 16px 60px;}
          footer{padding:36px 24px;flex-direction:column;text-align:center;}
        }
      `}</style>

      <Navbar cta="shop" shopHref="/products" />

      <div className="wrap">
        {!post ? (
          <div className="loading-state">
            Post not found. <Link href="/blog">← Back to Blog</Link>
          </div>
        ) : (
          <>
            <div className="breadcrumb">
              <Link href="/">Home</Link><span>›</span>
              <Link href="/blog">Blog</Link><span>›</span>
              <span style={{color:"var(--text-3)"}}>{post.title}</span>
            </div>
            <Link href="/blog" className="back">← Back to Blog</Link>
            {post.badgeText && <div className="post-badge">{post.badgeText}</div>}
            <h1 className="post-title">{post.title}</h1>
            <div className="post-meta">
              <span>📅 {dateStr}</span>
              <span>📁 {post.category}</span>
            </div>
            {post.featured_image && (
              <SmartImage
                src={post.featured_image}
                alt={post.title}
                className="featured-img"
                width={1200}
                height={630}
                priority
                fetchPriority="high"
                sizes="(max-width: 768px) 100vw, 800px"
                style={{ width: "100%", height: "auto", maxHeight: 420, objectFit: "cover" }}
              />
            )}
            {post.excerpt && <div className="post-excerpt">{post.excerpt}</div>}
            {post.content && (
              <div className="post-content" dangerouslySetInnerHTML={{ __html: fixContentLinkRels(xss(post.content || "", xssOptions)) }} />
            )}

            {faqs.length > 0 && (
              <div className="faq-section">
                <div className="faq-title">{cmsText(sc, "blog_post_faq_title", "Frequently Asked Questions")}</div>
                {faqs.map((faq, i) => (
                  <div key={i} className={`faq-item ${openFaq === i ? "open" : ""}`}>
                    <div className="faq-q" onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                      <span className="faq-q-text">{faq.question}</span>
                      <span className="faq-chevron">▼</span>
                    </div>
                    <div className="faq-a">
                      <div className="faq-a-text">{faq.answer}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="cta-box">
              <div className="cta-title">{cmsText(sc, "blog_post_cta_title", "Ready to Shop?")}</div>
              <div className="cta-sub">{cmsText(sc, "blog_post_cta_sub", "Browse accessories, gadgets and everyday products delivered across Pakistan.")}</div>
              <a href={cmsText(sc, "blog_post_cta_link", "/products")} className="btn-primary">{cmsText(sc, "blog_post_cta_btn", "View Products →")}</a>
            </div>
          </>
        )}
      </div>

      <SiteFooter />

    </>
  );
}
