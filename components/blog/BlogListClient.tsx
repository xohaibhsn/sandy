"use client";

import { useState } from "react";
import Link from "next/link";
import BreadcrumbSchema from "@/components/BreadcrumbSchema";
import Navbar from "@/components/Navbar";
import SiteFooter from "@/components/SiteFooter";
import SmartImage from "@/components/SmartImage";
import { cmsText, useSiteContent } from "@/hooks/useSiteContent";
import type { BlogCard } from "@/lib/blogList";

const styles = `
*, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }
body { background:var(--bg); color:var(--ink); font-family:var(--font-body); overflow-x:hidden; }


  nav { position:fixed; top:0; left:0; right:0; z-index:100; padding:18px 60px;
    display:flex; align-items:center; justify-content:space-between;
    background:var(--bg); border-bottom:1px solid var(--line); box-shadow:0 1px 4px rgba(var(--black-rgb), 0.06); }
  .nav-logo { font-family:var(--font-logo); font-size:20px; font-weight:800; color:var(--ink); text-decoration:none; letter-spacing:2px; }
  .nav-links { display:flex; gap:36px; list-style:none; }
  .nav-links a { color:var(--ink); text-decoration:none; font-size:13px; font-weight:500; letter-spacing:1.5px; text-transform:uppercase; transition:color 0.3s; }
  .nav-links a:hover { color:var(--brand-ink); }
  .nav-cta { background:var(--brand) !important; color:white !important; padding:10px 24px !important; border-radius:30px !important; font-weight:600 !important; }
  .hamburger { display:none; flex-direction:column; gap:5px; cursor:pointer; background:none; border:none; padding:5px; z-index:101; }
  .hamburger span { display:block; width:25px; height:2px; background:var(--inverse-bg); }
  @media(max-width:768px){
    nav{padding:16px 24px;}
    .nav-links{display:none;}
    .nav-links.open{display:flex;flex-direction:column;position:fixed;top:0;left:0;width:100vw;height:100vh;background:var(--bg);align-items:center;justify-content:center;gap:28px;z-index:9999;margin:0;padding:0;}
    .hamburger{display:flex;}
  }

  .page-wrapper { position:relative; z-index:1; padding-top:100px; min-height:100vh; }

  .page-header { max-width:900px; margin:0 auto; padding:50px 24px 40px; text-align:center; }
  .section-tag { font-size:12px; letter-spacing:4px; text-transform:uppercase; color:var(--brand-ink); margin-bottom:12px; }
  .page-title { font-family:var(--font-display); font-size:clamp(1.8rem,3vw,2.5rem); font-weight:800; letter-spacing:-0.03em; color:var(--ink); margin-bottom:14px; }
  .page-title span { color:var(--brand-ink); -webkit-text-fill-color:var(--brand-ink); }
  .page-sub { color:var(--text-4); font-size:15px; line-height:1.7; }

  /* CATEGORIES */
  .categories { max-width:1100px; margin:0 auto; padding:0 24px 40px;
    display:flex; gap:12px; flex-wrap:wrap; justify-content:center; }
  .cat-btn { padding:8px 22px; border-radius:30px; font-size:13px; font-weight:500;
    cursor:pointer; transition:all 0.3s; border:1px solid var(--line);
    background:var(--surface-1); color:var(--ink); letter-spacing:0.5px; }
  .cat-btn:hover { border-color:var(--brand-ink); color:var(--brand-ink); background:var(--bg); }
  .cat-btn.active { background:var(--brand); color:var(--inverse-fg) !important;
    border-color:transparent; box-shadow:0 2px 8px rgba(var(--brand-rgb), 0.3); }

  /* FEATURED POST */
  .featured-post { max-width:1100px; margin:0 auto; padding:0 24px 50px; }
  .featured-card { background:var(--inverse-bg);
    border:1px solid rgba(var(--white-rgb), 0.1); border-radius:24px; overflow:hidden;
    display:grid; grid-template-columns:1fr 1fr; transition:all 0.3s; cursor:pointer;
    text-decoration:none; color:inherit; }
  .featured-card:hover { border-color:rgba(var(--brand-rgb), 0.6); box-shadow:0 20px 60px rgba(var(--black-rgb), 0.3); transform:translateY(-4px); }
  .featured-card * { color:var(--inverse-fg); }
  .featured-image { background:linear-gradient(135deg,rgba(var(--rgb-extra-9), 0.8),rgba(var(--brand-rgb), 0.6));
    display:flex; align-items:center; justify-content:center; font-size:80px; min-height:280px;
    border-right:1px solid rgba(var(--white-rgb), 0.08); position:relative; }
  .featured-content { padding:40px; display:flex; flex-direction:column; justify-content:center; }
  .post-badge { display:inline-block; background:var(--brand);
    color:var(--inverse-fg) !important; font-size:10px; font-weight:700; padding:4px 14px; border-radius:20px;
    letter-spacing:1.5px; text-transform:uppercase; margin-bottom:16px; width:fit-content; }
  .post-badge.guide { background:var(--success); color:var(--inverse-fg) !important; }
  .post-badge.news { background:var(--c-ea580c); color:var(--inverse-fg) !important; }
  .post-badge.tips { background:var(--c-2563eb); color:var(--inverse-fg) !important; }
  .featured-title { font-family:var(--font-display); font-size:clamp(1.5rem,2.5vw,2rem); font-weight:700;
    color:var(--inverse-fg) !important; margin-bottom:14px; line-height:1.3; }
  .featured-excerpt { font-size:14px; color:var(--line-3) !important; line-height:1.8; margin-bottom:20px; }
  .post-meta { display:flex; gap:16px; align-items:center; font-size:12px; color:var(--muted-4) !important; margin-bottom:20px; }
  .read-more { color:var(--inverse-fg) !important; font-size:14px; font-weight:600; text-decoration:none; border-bottom:1px solid rgba(var(--white-rgb), 0.4); transition:all 0.2s; }
  .read-more:hover { color:var(--c-bfa5ff) !important; border-bottom-color:var(--c-bfa5ff); }

  /* BLOG GRID */
  .blog-grid { max-width:1100px; margin:0 auto; padding:0 24px 80px;
    display:grid; grid-template-columns:repeat(auto-fill,minmax(320px,1fr)); gap:24px; }
  .blog-card { background:var(--bg);
    border:1px solid var(--line); border-radius:16px; overflow:hidden;
    transition:all 0.3s; cursor:pointer; box-shadow:0 2px 8px rgba(var(--black-rgb), 0.06);
    text-decoration:none; color:inherit; display:block; }
  .blog-card:hover { transform:translateY(-4px); border-color:var(--brand-ink); box-shadow:0 8px 24px rgba(var(--black-rgb), 0.12); }
  .card-image { height:160px; display:flex; align-items:center; justify-content:center;
    font-size:52px; background:var(--surface-1);
    border-bottom:1px solid var(--line); overflow:hidden; position:relative; }
  .card-image img { width:100%; height:100%; object-fit:cover; }
  .card-body { padding:20px; }
  .card-title { font-family:var(--font-display); font-size:15px; font-weight:700; color:var(--ink) !important; margin-bottom:8px; line-height:1.4; }
  .card-excerpt { font-size:13px; color:var(--text-4) !important; line-height:1.7; margin-bottom:14px; }
  .card-footer { display:flex; justify-content:space-between; align-items:center; }
  .card-meta { font-size:11px; color:var(--muted-2) !important; }

  /* UPDATES (WhatsApp) */
  .newsletter { max-width:700px; margin:0 auto 80px; padding:0 24px; }
  .newsletter-box { background:var(--inverse-bg);
    border:1px solid rgba(var(--white-rgb), 0.1); border-radius:16px; padding:50px 40px; text-align:center; }
  .newsletter-title { font-family:var(--font-display); font-size:clamp(20px,3vw,30px); font-weight:700; color:var(--inverse-fg) !important; margin-bottom:12px; }
  .newsletter-sub { color:var(--line-3) !important; font-size:14px; margin-bottom:28px; }
  .newsletter-form { display:flex; gap:12px; max-width:450px; margin:0 auto; justify-content:center; }
  .newsletter-btn { background:var(--brand);
    color:var(--inverse-fg) !important; border:none; padding:14px 28px; border-radius:8px; font-size:14px;
    font-weight:600; cursor:pointer; transition:all 0.2s; white-space:nowrap; text-decoration:none; display:inline-block; }
  .newsletter-btn:hover { background:var(--brand-dark); transform:translateY(-1px); }

  footer { position:relative; z-index:1; padding:40px 60px;
    border-top:1px solid rgba(var(--accent-glow-rgb), 0.15);
    display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px; }
  .footer-logo { font-family:var(--font-display); font-size:16px; font-weight:800; color:var(--inverse-fg); }
  .footer-links { display:flex; gap:20px; list-style:none; flex-wrap:wrap; }
  .footer-links a { color:rgba(var(--white-rgb), 0.65); text-decoration:none; font-size:13px; transition:color 0.3s; }
  .footer-links a:hover { color:var(--brand-ink); }
  .footer-copy { font-size:12px; color:rgba(var(--white-rgb), 0.55); }

  .whatsapp-btn { position:fixed; bottom:30px; right:30px; z-index:999; width:58px; height:58px;
    border-radius:50%; background:linear-gradient(135deg,var(--wa),var(--wa-dark));
    display:flex; align-items:center; justify-content:center;
    box-shadow:0 4px 25px rgba(var(--wa-rgb), 0.5); text-decoration:none; font-size:26px; transition:all 0.3s; }
  .whatsapp-btn:hover { transform:scale(1.15); }

  @media(max-width:768px){
    .featured-card{grid-template-columns:1fr;}
    .featured-image{min-height:180px;}
    .newsletter-form{flex-direction:column;}
    .newsletter-box{padding:36px 24px;}
    footer{padding:30px 24px;flex-direction:column;text-align:center;}
  }
`;

type Props = {
  cards: BlogCard[];
  categories: string[];
  whatsappUrl: string;
  emptyText: string;
};

export default function BlogListClient({
  cards,
  categories,
  whatsappUrl,
  emptyText,
}: Props) {
  const [activeCategory, setActiveCategory] = useState("All");
  const sc = useSiteContent();
  const showCategoryBar = categories.length > 2;
  const featuredPost = cards.find((p) => p.featured);
  const filteredPosts = cards.filter(
    (p) => !p.featured && (activeCategory === "All" || p.category === activeCategory)
  );
  const updatesEnabled = cmsText(sc, "blog_updates_enabled", "1") === "1";
  const readMore = cmsText(sc, "blog_read_more", "Read →");

  return (
    <>
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "https://sandy.com.pk" },
          { name: "Blog", url: "https://sandy.com.pk/blog" },
        ]}
      />
      <style>{styles}</style>

      <Navbar cta="shop" shopHref="/" />

      <div className="page-wrapper">
        <div className="page-header">
          <div className="section-tag">✦ {cmsText(sc, "blog_tag", "Our Blog")}</div>
          <h1 className="page-title">{cmsText(sc, "blog_title", "Tips, Guides & Updates")}</h1>
          <p className="page-sub">
            {cmsText(sc, "blog_subtitle", "Everything you need to get the most out of your products.")}
          </p>
        </div>

        {showCategoryBar && (
          <div className="categories">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`cat-btn ${activeCategory === cat ? "active" : ""}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {cards.length === 0 ? (
          <p style={{ textAlign: "center", color: "var(--muted)", margin: "40px 0" }}>
            {emptyText}
          </p>
        ) : (
          <>
            {featuredPost &&
              (activeCategory === "All" || activeCategory === featuredPost.category) && (
                <div className="featured-post">
                  <Link href={`/blog/${featuredPost.slug}`} className="featured-card">
                    <div className="featured-image">
                      {featuredPost.featured_image ? (
                        <SmartImage
                          src={featuredPost.featured_image}
                          alt={featuredPost.title}
                          fill
                          sizes="(max-width:768px) 100vw, 50vw"
                          style={{ objectFit: "cover" }}
                        />
                      ) : (
                        featuredPost.emoji
                      )}
                    </div>
                    <div className="featured-content">
                      <span className={`post-badge ${featuredPost.badge}`}>
                        ⭐ {cmsText(sc, "blog_featured_label", "Featured")} — {featuredPost.badgeText}
                      </span>
                      <div className="featured-title">{featuredPost.title}</div>
                      <p className="featured-excerpt">{featuredPost.excerpt}</p>
                      <div className="post-meta">
                        <span>📅 {featuredPost.date}</span>
                        <span>⏱ {featuredPost.readTime}</span>
                      </div>
                      <span className="read-more">{readMore}</span>
                    </div>
                  </Link>
                </div>
              )}

            <div className="blog-grid">
              {filteredPosts.map((post) => (
                <Link
                  key={post.id}
                  href={`/blog/${post.slug}`}
                  className="blog-card"
                >
                  <div className="card-image">
                    {post.featured_image ? (
                      <SmartImage
                        src={post.featured_image}
                        alt={post.title}
                        fill
                        sizes="(max-width:768px) 100vw, 33vw"
                        style={{ objectFit: "cover" }}
                      />
                    ) : (
                      post.emoji
                    )}
                  </div>
                  <div className="card-body">
                    <span className={`post-badge ${post.badge}`}>{post.badgeText}</span>
                    <div className="card-title" style={{ marginTop: "12px" }}>
                      {post.title}
                    </div>
                    <p className="card-excerpt">{post.excerpt}</p>
                    <div className="card-footer">
                      <div className="card-meta">
                        📅 {post.date} · ⏱ {post.readTime}
                      </div>
                      <span className="read-more">{readMore}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}

        {updatesEnabled && (
          <div className="newsletter">
            <div className="newsletter-box">
              <div className="newsletter-title">
                {cmsText(
                  sc,
                  "blog_newsletter_title",
                  cmsText(sc, "footer_tagline", "Stay in the Loop")
                )}
              </div>
              <p className="newsletter-sub">
                {cmsText(
                  sc,
                  "blog_updates_sub",
                  "Get new guides and offers on WhatsApp."
                )}
              </p>
              <div className="newsletter-form">
                <a
                  className="newsletter-btn"
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {cmsText(sc, "blog_updates_btn", "Get updates on WhatsApp")}
                </a>
              </div>
            </div>
          </div>
        )}

        <SiteFooter />
      </div>
    </>
  );
}
