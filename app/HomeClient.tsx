"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import xss from "xss";
import { fixContentLinkRels } from "@/lib/seoLinks";
import { looksLikeHtml, plainLinesToListHtml } from "@/lib/contentHtml";
import { useCart } from "./lib/cartContext";
import Navbar from "@/components/Navbar";
import HeroSlider from "@/components/HeroSlider";
import SiteFooter from "@/components/SiteFooter";
import SmartImage from "@/components/SmartImage";
import { cmsText, loadSiteContent, useSiteContent } from "@/hooks/useSiteContent";
import { formatPrice } from "@/lib/site";
import { CMS_PRODUCT_TYPE_DEFAULTS, normalizeProductType } from "@/lib/productTypes";

const cardDescXss = {
  whiteList: {
    p: [], strong: [], em: [], u: [],
    br: [], span: [], a: ["href"],
    ul: [], ol: [], li: [],
  } as Record<string, string[]>,
  stripIgnoreTag: true,
};

const richContentXss = {
  whiteList: {
    h1: [], h2: [], h3: [], h4: [],
    p: ["style", "class"],
    strong: [], em: [], u: [], s: [], b: [], i: [],
    ul: [], ol: [], li: [],
    blockquote: [],
    a: ["href", "target", "rel"],
    br: [], hr: [],
    span: ["style", "class"],
    div: ["style", "class"],
  } as Record<string, string[]>,
  stripIgnoreTag: true,
};

interface Product {
  id: number;
  name: string;
  description: string;
  short_description?: string | null;
  slug?: string | null;
  price: number;
  badge: string | null;
  image: string | null;
  product_type?: string | null;
}

interface SectionItem {
  icon?: string;
  title?: string;
  description?: string;
  name?: string;
  rating?: number;
  text?: string;
}

interface SectionBlock {
  title?: string;
  subtitle?: string;
  show_count?: number | string;
  button_text?: string;
  items?: SectionItem[];
}

interface HomeClientProps {
  topHeroTitle?: string;
  topHeroSubtitle?: string;
  heroTitle?: string;
  heroSubtitle?: string;
}

function formatHeroTitle(title: string) {
  const words = title.trim().split(/\s+/);
  if (words.length <= 2) {
    return <>{title}</>;
  }
  const lead = words.slice(0, -2).join(" ");
  const accent = words.slice(-2).join(" ");
  return (
    <>
      {lead}
      <br />
      <span>{accent}</span>
    </>
  );
}

export default function HomeClient({
  topHeroTitle = "S&Y — Quality products, delivered across Pakistan",
  topHeroSubtitle = "Handpicked quality, authentic products, fast delivery.",
  heroTitle = "Quality products, delivered across Pakistan",
  heroSubtitle = "S&Y is your Pakistani online store for accessories, gadgets and everyday essentials.",
}: HomeClientProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [, setAdded] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [hoveringId, setHoveringId] = useState<number | null>(null);
  const [slides, setSlides] = useState<string[]>([]);
  const [featureList, setFeatureList] = useState<string[]>([
    "Authentic, carefully selected products",
    "Nationwide delivery across Pakistan",
    "Cash on Delivery available",
    "JazzCash, Easypaisa and bank transfer",
    "WhatsApp support",
    "Easy returns on faulty items",
    "No hidden fees",
    "Secure checkout",
    "Fast order processing",
    "Quality you can trust",
  ]);
  const [featuresHtml, setFeaturesHtml] = useState("");
  const [heroBtns, setHeroBtns] = useState({
    primaryText: "Shop Now",
    primaryLink: "/products",
    primaryShow: true,
    secondaryText: "Learn More",
    secondaryLink: "/about",
    secondaryShow: true,
  });
  const [heroStats, setHeroStats] = useState([
    { num: "500+", label: "Happy Customers" },
    { num: "4.9★", label: "Average Rating" },
    { num: "24/7", label: "Support" },
  ]);
  const [trustItems, setTrustItems] = useState([
    { title: "Cash on Delivery", sub: "Pay when it arrives" },
    { title: "Free Delivery", sub: "Across Pakistan" },
    { title: "Authentic Goods", sub: "Handpicked quality" },
    { title: "Easy Returns", sub: "Faulty items replaced" },
  ]);
  const [heroTag, setHeroTag] = useState("S&Y · Pakistan");
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterDone, setNewsletterDone] = useState(false);
  const { addToCart, removeFromCart, cart } = useCart();
  const sc = useSiteContent();
  const router = useRouter();

  const handleSearch = () => {
    const q = searchTerm.trim();
    if (q) router.push(`/products?q=${encodeURIComponent(q)}`);
  };

  // Section data from DB
  const [sec, setSec] = useState<Record<string, SectionBlock | undefined>>({
    home_features: { title:"Why Choose Us", items:[{icon:"⚡",title:"Fast Delivery",description:"Across Pakistan"},{icon:"🔒",title:"Authentic",description:"Quality you can trust"},{icon:"💬",title:"WhatsApp Support",description:"Always here for you"},{icon:"🚚",title:"Cash on Delivery",description:"Pay when it arrives"}] },
  });
  const [sectionOn, setSectionOn] = useState<Record<string, boolean>>({
    home_features: true,
    home_testimonials: false,
  });

  useEffect(() => {
    fetch('/api/products')
      .then(res => res.json())
      .then(data => { setProducts(Array.isArray(data) ? data : []); setLoading(false); })
      .catch(() => setLoading(false));
    fetch('/api/sections?page=home')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) {
          const map: Record<string, SectionBlock | undefined> = {};
          const on: Record<string, boolean> = {};
          data.forEach((s: { key: string; data: SectionBlock }) => {
            map[s.key] = s.data;
            on[s.key] = true;
          });
          setSec((prev) => ({ ...prev, ...map }));
          setSectionOn(on);
        }
      })
      .catch(() => {});
    loadSiteContent()
      .then(data => {
        if (!data || typeof data !== 'object') return;
        const slideUrls = [
          data.hero_slide_1,
          data.hero_slide_2,
          data.hero_slide_3,
          data.hero_slide_4,
        ].filter((u): u is string => typeof u === 'string' && !!u.trim());
        setSlides(slideUrls);
        if (typeof data.home_features_list === 'string' && data.home_features_list.trim()) {
          const raw = data.home_features_list.trim();
          if (looksLikeHtml(raw)) {
            setFeaturesHtml(raw);
            setFeatureList([]);
          } else {
            const items = raw
              .split(/\r?\n/)
              .map((s: string) => s.trim())
              .filter(Boolean);
            if (items.length) {
              setFeatureList(items);
              setFeaturesHtml(plainLinesToListHtml(raw));
            }
          }
        }
        setHeroBtns({
          primaryText: (data.home_hero_btn_text || "").trim() || "Shop Now",
          primaryLink: (data.home_hero_btn_link || "").trim() || "/products",
          primaryShow: data.home_hero_btn_show !== "0",
          secondaryText: (data.home_hero_btn2_text || "").trim() || "Learn More",
          secondaryLink: (data.home_hero_btn2_link || "").trim() || "/about",
          secondaryShow: data.home_hero_btn2_show !== "0",
        });
        setHeroStats([
          {
            num: (data.home_stat1_num || "").trim() || "500+",
            label: (data.home_stat1_label || "").trim() || "Happy Customers",
          },
          {
            num: (data.home_stat2_num || "").trim() || "4.9★",
            label: (data.home_stat2_label || "").trim() || "Average Rating",
          },
          {
            num: (data.home_stat3_num || "").trim() || "24/7",
            label: (data.home_stat3_label || "").trim() || "Support",
          },
        ]);
        setTrustItems([
          { title: (data.home_trust_1_title || "").trim() || "Cash on Delivery", sub: (data.home_trust_1_sub || "").trim() || "Pay when it arrives" },
          { title: (data.home_trust_2_title || "").trim() || "Free Delivery", sub: (data.home_trust_2_sub || "").trim() || "Across Pakistan" },
          { title: (data.home_trust_3_title || "").trim() || "Authentic Goods", sub: (data.home_trust_3_sub || "").trim() || "Handpicked quality" },
          { title: (data.home_trust_4_title || "").trim() || "Easy Returns", sub: (data.home_trust_4_sub || "").trim() || "Faulty items replaced" },
        ]);
        setHeroTag((data.home_hero_tag || "").trim() || (data.home_tagline || "").trim() || "S&Y · Pakistan");
      })
      .catch(() => {});
    return () => {};
  }, []);

  const handleAddToCart = (p: Product) => {
    addToCart({
      id: p.id,
      name: p.name,
      price: Number(p.price),
      qty: 1,
      product_type: normalizeProductType(p.product_type),
    });
    setAdded(p.id);
    setTimeout(() => setAdded(null), 1500);
  };

  const pbHero = sectionOn.home_hero ? sec.home_hero : null;
  const mainHeroTitle = (pbHero?.title || "").trim() || heroTitle;
  const mainHeroSubtitle = (pbHero?.subtitle || "").trim() || heroSubtitle;
  const featured: SectionBlock = sectionOn.home_featured_products ? (sec.home_featured_products || {}) : {};
  const featuredTitle = (featured.title || "").trim() || "Featured products";
  const featuredTag = (featured.subtitle || "").trim() || "The Collection";
  const showCount = Number(featured.show_count) > 0 ? Number(featured.show_count) : 8;
  const news = sectionOn.home_newsletter ? sec.home_newsletter : null;

  const submitNewsletter = async () => {
    const email = newsletterEmail.trim();
    if (!email) return;
    try {
      await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Newsletter", email, subject: "Newsletter", message: "Please add me to the S&Y newsletter." }),
      });
    } catch {
      // still show thanks — list capture is best-effort
    }
    setNewsletterDone(true);
  };

  return (
    <>
      <style>{`
*, *::before, *::after { margin:0; padding:0; box-sizing:border-box; }
        :root { --purple:var(--brand); --purple-dark:var(--brand-dark); --black:var(--c-1a1a1a); --text:var(--ink); --border:var(--line); --gray:var(--surface-1); --gray-text:var(--muted); }
        body { background:var(--bg); color:var(--ink); font-family:var(--font-body); overflow-x:hidden; }
        nav { position:fixed; top:0; left:0; right:0; z-index:100; padding:18px 60px; display:flex; align-items:center; justify-content:space-between; background:var(--bg); border-bottom:1px solid var(--line); box-shadow:0 1px 4px rgba(var(--black-rgb), 0.06); transition:all 0.3s; }
        .nav-logo { font-family:var(--font-logo); font-size:20px; font-weight:800; color:var(--ink); text-decoration:none; letter-spacing:2px; }
        .nav-links { display:flex; gap:36px; list-style:none; }
        .nav-links a { color:var(--ink); text-decoration:none; font-size:13px; font-weight:500; letter-spacing:1.5px; text-transform:uppercase; transition:color 0.2s; }
        .nav-links a:hover { color:var(--brand-ink); }
        .nav-cta { background:var(--brand) !important; color:var(--inverse-fg) !important; padding:10px 24px !important; border-radius:30px !important; font-weight:600 !important; }
        .nav-cta:hover { background:var(--c-1a1a1a) !important; }
        .hamburger { display:none; flex-direction:column; gap:5px; cursor:pointer; background:none; border:none; padding:5px; z-index:101; }
        .hamburger span { display:block; width:25px; height:2px; background:var(--ink); border-radius:2px; }
        .page-wrapper { position:relative; z-index:1; padding-top:80px; background:var(--bg); }
        /* SEO HERO — clean, above products */
        /* SEO HERO SLIDER */
        .home-seo-hero { display:none; }
        .slider-hero-inner { max-width:640px; }
        .slider-hero-inner h1 {
          font-family:var(--font-display);
          font-size:clamp(2rem,4vw,3.2rem);
          font-weight:800;
          letter-spacing:-0.02em;
          color:var(--inverse-fg) !important;
          -webkit-text-fill-color:var(--inverse-fg) !important;
          line-height:1.1;
          margin:0 0 14px;
          text-shadow:0 2px 8px rgba(var(--black-rgb), 0.8);
        }
        .slider-hero-inner h1 span,
        .slider-hero-inner h1 * {
          color:var(--inverse-fg) !important;
          -webkit-text-fill-color:var(--inverse-fg) !important;
        }
        .slider-hero-inner h1 span {
          color:var(--inverse-fg) !important;
          -webkit-text-fill-color:var(--inverse-fg) !important;
        }
        .slider-hero-inner p {
          font-family:var(--font-body);
          font-size:clamp(0.95rem,1.5vw,1.1rem);
          font-weight:400;
          color:rgba(var(--white-rgb), 0.92) !important;
          -webkit-text-fill-color:rgba(var(--white-rgb), 0.92) !important;
          line-height:1.7;
          margin:0 0 28px;
          max-width:440px;
          text-shadow:0 1px 4px rgba(var(--black-rgb), 0.45);
        }
        .slider-hero-btns { display:flex; gap:14px; flex-wrap:wrap; }
        .slider-btn-primary {
          font-family:var(--font-body);
          background:var(--inverse-fg); color:var(--inverse-bg);
          padding:14px 28px; border-radius:2px;
          font-size:12px; font-weight:600; letter-spacing:0.12em; text-transform:uppercase;
          text-decoration:none; display:inline-block; transition:all 0.2s;
        }
        .slider-btn-primary:hover { background:var(--inverse-bg); color:var(--inverse-fg); }
        .slider-btn-secondary {
          font-family:var(--font-body);
          background:transparent;
          border:1px solid rgba(var(--white-rgb), 0.7);
          color:var(--inverse-fg); padding:14px 28px; border-radius:2px;
          font-size:12px; font-weight:600; letter-spacing:0.12em; text-transform:uppercase;
          text-decoration:none; display:inline-block;
          transition:all 0.2s;
        }
        .slider-btn-secondary:hover { background:var(--inverse-fg); color:var(--inverse-bg); }
        .trust-bar {
          display:grid; grid-template-columns:repeat(4,1fr);
          max-width:1300px; margin:0 auto; padding:0 48px;
          border-bottom:1px solid var(--line-warm);
        }
        .trust-item {
          padding:22px 16px; text-align:center;
          border-right:1px solid var(--line-warm);
        }
        .trust-item:last-child { border-right:none; }
        .trust-item strong { display:block; font-size:12px; letter-spacing:0.1em; text-transform:uppercase; color:var(--ink); margin-bottom:4px; font-weight:700; }
        .trust-item span { font-size:13px; color:var(--muted-warm); }
        /* PRODUCTS HEADER */
        .products-header { max-width:1300px; margin:0 auto; padding:50px 60px 28px; display:flex; justify-content:space-between; align-items:flex-end; }
        .products-header-left {}
        .section-tag { font-family:var(--font-body); font-size:11px; letter-spacing:0.18em; text-transform:uppercase; color:var(--muted-warm); margin-bottom:10px; display:block; font-weight:600; }
        .section-title { font-family:var(--font-display); font-size:clamp(1.5rem,2.5vw,2.2rem); font-weight:700; letter-spacing:-0.03em; color:var(--ink); }
        .section-title span { color:var(--ink); }
        .view-all-link { font-size:12px; font-weight:600; color:var(--ink); text-decoration:none; letter-spacing:0.1em; text-transform:uppercase; border-bottom:1px solid var(--ink); padding-bottom:2px; transition:opacity 0.2s; white-space:nowrap; }
        .view-all-link:hover { opacity:0.55; }
        .search-wrap { max-width:1300px; margin:0 auto; padding:0 48px 36px; }
        .search-bar { display:flex; align-items:center; gap:10px; background:var(--bg); border:1px solid var(--line-warm); border-radius:2px; padding:6px 6px 6px 20px; transition:border-color 0.2s; }
        .search-bar:focus-within { border-color:var(--ink); }
        .search-input { flex:1; border:none; outline:none; font-size:15px; color:var(--ink); background:transparent; font-family:var(--font-body); padding:8px 0; }
        .search-input::placeholder { color:var(--muted-4); }
        .search-btn { background:var(--inverse-bg); color:var(--inverse-fg); border:none; border-radius:2px; padding:12px 22px; font-size:12px; font-weight:600; letter-spacing:0.1em; text-transform:uppercase; cursor:pointer; transition:all 0.2s; white-space:nowrap; font-family:var(--font-body); }
        .search-btn:hover { background:var(--text-2); }
        .products-grid { max-width:1300px; margin:0 auto; padding:0 60px 20px; display:grid; grid-template-columns:repeat(auto-fill,minmax(270px,1fr)); gap:22px; }
        .products-grid > * { min-width:0; }
        .view-all-wrap { max-width:1300px; margin:0 auto; padding:20px 60px 50px; text-align:center; }
        .view-all-btn { display:inline-block; background:var(--inverse-bg); color:var(--inverse-fg); padding:14px 36px; border-radius:2px; font-size:12px; font-weight:600; letter-spacing:0.12em; text-transform:uppercase; text-decoration:none; transition:all 0.2s; }
        .view-all-btn:hover { background:var(--text-2); }
        /* HERO — LIGHT SECTION (combined scroll + stats outside) */
        .hero-outer { background:var(--bg); border-top:1px solid var(--line); }
        .hero {
          background:transparent;
          padding:56px 60px 64px;
          max-width:1300px;
          margin:0 auto;
          display:block;
        }
        .hero-combined {
          border:1px solid var(--line);
          border-radius:16px;
          background:linear-gradient(180deg,var(--bg) 0%,var(--surface-3) 100%);
          overflow:hidden;
          box-shadow:0 4px 24px rgba(var(--black-rgb), 0.04);
        }
        .hero-combined-scroll {
          height: 420px;
          max-height: 420px;
          overflow-x: hidden;
          overflow-y: auto;
          scroll-behavior: smooth;
          padding: 36px 40px 32px;
          box-sizing: border-box;
          -webkit-overflow-scrolling: touch;
          display: flex;
          flex-direction: column;
          gap: 0;
          align-items: stretch;
        }
        .hero-combined-scroll::-webkit-scrollbar { width: 5px; }
        .hero-combined-scroll::-webkit-scrollbar-track { background: var(--c-f3f4f6); border-radius: 4px; }
        .hero-combined-scroll::-webkit-scrollbar-thumb { background: var(--brand); border-radius: 4px; }
        .hero-content { max-width: 820px; }
        .hero-tag { font-family:var(--font-body); font-size:12px; letter-spacing:0.12em; text-transform:uppercase; color:var(--brand-ink); margin-bottom:14px; display:block; font-weight:700; }
        .hero-title { font-family:var(--font-display); font-size:clamp(1.7rem,3.2vw,2.5rem); font-weight:800; letter-spacing:-0.02em; color:var(--ink) !important; -webkit-text-fill-color:var(--ink) !important; line-height:1.15; margin-bottom:16px; }
        .hero-title span { color:var(--brand-ink) !important; -webkit-text-fill-color:var(--brand-ink) !important; }
        .hero-subtitle { font-family:var(--font-body); font-size:clamp(0.95rem,1.6vw,1.15rem); font-weight:400; color:var(--c-64748b); line-height:1.7; margin-bottom:22px; max-width:720px; }
        .hero-btns { display:flex; gap:12px; flex-wrap:wrap; margin-bottom:0; }
        .hero-btn-primary { font-family:var(--font-body); background:var(--inverse-bg); color:var(--inverse-fg); padding:14px 28px; border-radius:2px; font-size:12px; font-weight:600; letter-spacing:0.1em; text-transform:uppercase; text-decoration:none; transition:all 0.2s; display:inline-block; }
        .hero-btn-primary:hover { background:var(--text-2); }
        .hero-btn-secondary { font-family:var(--font-body); background:transparent; color:var(--ink); padding:14px 28px; border-radius:2px; border:1px solid var(--ink); font-size:12px; font-weight:600; letter-spacing:0.1em; text-transform:uppercase; text-decoration:none; transition:all 0.2s; display:inline-block; }
        .hero-btn-secondary:hover { background:var(--inverse-bg); color:var(--inverse-fg); }
        .hero-features-wrap {
          min-width: 0;
          width: 100%;
          max-width: 820px;
          margin: 28px 0 0;
          padding: 28px 0 0;
          border-top: 1px solid var(--line);
        }
        .hero-service-content {
          font-family: var(--font-body);
          font-size: 16px;
          font-weight: 500;
          color: var(--c-374151);
          line-height: 1.75;
        }
        .hero-service-content h1,
        .hero-service-content h2,
        .hero-service-content h3,
        .hero-service-content h4 {
          font-family: var(--font-display);
          color: var(--ink);
          font-weight: 800;
          letter-spacing: -0.02em;
          line-height: 1.3;
          margin: 0 0 12px;
        }
        .hero-service-content h2 { font-size: 1.35rem; }
        .hero-service-content h3 { font-size: 1.15rem; }
        .hero-service-content h4 { font-size: 1.05rem; }
        .hero-service-content p { margin: 0 0 14px; }
        .hero-service-content p:last-child { margin-bottom: 0; }
        .hero-service-content ul,
        .hero-service-content ol { margin: 0 0 14px; padding-left: 1.25em; }
        .hero-service-content li { margin-bottom: 8px; }
        .hero-service-content a { color: var(--brand-ink); text-decoration: underline; }
        .hero-service-content strong, .hero-service-content b { color: var(--ink); font-weight: 700; }
        .hero-service-content blockquote {
          margin: 0 0 14px;
          padding: 10px 14px;
          border-left: 3px solid var(--brand);
          background: var(--brand-50);
          color: var(--brand-dark);
        }
        .hero-features {
          display:grid;
          grid-template-columns:1fr;
          gap:12px;
          align-content:start;
        }
        .hero-features.feature-list {
          height: auto;
          max-height: none;
          overflow: visible;
          padding: 0;
          border: none;
          border-radius: 0;
          background: transparent;
        }
        .hero-feature-item {
          display:flex;
          align-items:flex-start;
          gap:10px;
          font-family:var(--font-body);
          font-size:15px;
          font-weight:500;
          color:var(--c-374151);
          line-height:1.45;
          padding:8px 12px;
          background:var(--bg);
          border:1px solid var(--c-eeeeee);
          border-radius:10px;
        }
        .hero-feature-check {
          flex-shrink:0;
          width:20px;
          height:20px;
          margin-top:1px;
          color:var(--success);
          font-size:16px;
          line-height:1;
        }
        .hero-stats {
          display:flex;
          justify-content:center;
          gap:48px;
          margin-top:28px;
          padding:22px 16px 0;
          border-top:1px solid var(--line);
          text-align:center;
        }
        .stat-item { min-width: 110px; }
        .stat-num { font-family:var(--font-display); font-size:2rem; font-weight:800; color:var(--ink); letter-spacing:-0.02em; display:block; }
        .stat-label { font-family:var(--font-body); font-size:0.75rem; font-weight:600; color:var(--c-64748b); letter-spacing:0.08em; text-transform:uppercase; }
        /* FEATURES — LIGHT SECTION */
        .features-outer { background:var(--surface-1); }
        .product-card { background:var(--bg); border:none; border-radius:0; overflow:hidden; transition:opacity 0.3s; cursor:pointer; position:relative; box-shadow:none; min-width:0; }
        .product-card:hover { transform:none; box-shadow:none; opacity:0.88; }
        .product-image { width:100%; aspect-ratio:1/1; background:var(--surface-warm); border-bottom:none; display:flex; align-items:center; justify-content:center; position:relative; overflow:hidden; }
        .product-image img { width:100%; height:100%; object-fit:cover; }
        .image-placeholder { display:flex; flex-direction:column; align-items:center; gap:10px; color:var(--line-3); }
        .image-placeholder svg { width:48px; height:48px; opacity:0.4; }
        .image-placeholder span { font-size:11px; letter-spacing:2px; text-transform:uppercase; color:var(--muted-4); }
        .badge { position:absolute; top:12px; left:12px; z-index:2; background:var(--inverse-bg); color:var(--inverse-fg); font-size:10px; font-weight:600; padding:5px 10px; border-radius:0; letter-spacing:0.08em; }
        .badge.gold { background:var(--inverse-bg); color:var(--inverse-fg); }
        .badge.new { background:var(--inverse-bg); color:var(--inverse-fg); }
        .badge.bundle { background:var(--inverse-bg); color:var(--inverse-fg); }
        .product-info { padding:16px 4px 8px; }
        .product-name { font-family:var(--font-display); font-size:15px; font-weight:600; letter-spacing:-0.01em; color:var(--ink); margin-bottom:6px; overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; word-break:break-word; }
        .product-desc,.product-short-desc { font-family:var(--font-body); font-size:13px; font-weight:400; color:var(--muted-warm); line-height:1.6; margin-bottom:12px; overflow:hidden; display:-webkit-box; -webkit-line-clamp:1; -webkit-box-orient:vertical; }
        .product-short-desc p { margin:0; display:-webkit-box; -webkit-line-clamp:1; -webkit-box-orient:vertical; overflow:hidden; font-size:13px; color:var(--muted-warm); font-family:var(--font-body); }
        .product-short-desc strong,.product-desc strong { font-weight:700; color:var(--text-2); }
        .product-short-desc a,.product-desc a { color:var(--ink); text-decoration:underline; }
        .product-footer { display:flex; align-items:center; justify-content:space-between; gap:8px; }
        .product-price { font-size:1.05rem; font-weight:600; letter-spacing:-0.02em; color:var(--ink); font-family:var(--font-display); white-space:nowrap; }
        .add-btn { font-family:var(--font-body); background:var(--inverse-bg); color:var(--inverse-fg); border:none; padding:9px 16px; border-radius:2px; font-size:11px; font-weight:600; letter-spacing:0.08em; text-transform:uppercase; cursor:pointer; transition:all 0.2s; white-space:nowrap; }
        .add-btn:hover { background:var(--text-2); }
        .add-btn.added { background:var(--success); }
        .loading { text-align:center; padding:60px; color:var(--muted); font-size:18px; }
        .features-section { max-width:1300px; margin:0 auto; padding:60px 60px 70px; background:transparent; }
        .features-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:16px; margin-top:40px; }
        .feature-item { padding:28px 8px; border-radius:0; background:transparent; border:none; border-top:1px solid var(--line-warm); transition:none; }
        .feature-item:hover { box-shadow:none; transform:none; }
        .feature-icon { font-size:28px; margin-bottom:14px; display:block; }
        .feature-title { font-weight:700; font-size:15px; color:var(--ink); margin-bottom:7px; }
        .feature-desc { font-size:13px; color:var(--muted); line-height:1.6; }
        footer { background:var(--inverse-bg); padding:50px 60px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:20px; }
        .footer-logo { font-family:var(--font-display); font-size:17px; font-weight:800; color:var(--inverse-fg); }
        .footer-links { display:flex; gap:24px; list-style:none; flex-wrap:wrap; }
        .footer-links a { color:rgba(var(--white-rgb), 0.6); text-decoration:none; font-size:13px; transition:color 0.2s; }
        .footer-links a:hover { color:var(--inverse-fg); }
        .footer-copy { font-size:12px; color:rgba(var(--white-rgb), 0.4); }
        .home-newsletter { max-width:1300px; margin:0 auto; padding:0 60px 70px; }
        .home-newsletter-box { background:var(--inverse-bg); color:var(--inverse-fg); padding:48px 40px; text-align:center; }
        .home-newsletter-title { font-family:var(--font-display); font-size:clamp(1.4rem,3vw,2rem); font-weight:700; margin-bottom:10px; }
        .home-newsletter-sub { color:rgba(var(--white-rgb), 0.7); font-size:15px; margin-bottom:24px; }
        .home-newsletter-form { display:flex; gap:10px; max-width:480px; margin:0 auto; }
        .home-newsletter-form input { flex:1; padding:12px 16px; border:none; font-size:14px; }
        .home-newsletter-form button { background:var(--inverse-fg); color:var(--inverse-bg); border:none; padding:12px 20px; font-weight:700; cursor:pointer; letter-spacing:0.06em; text-transform:uppercase; font-size:12px; }
        @media(max-width:768px){
          .home-newsletter { padding:0 16px 50px; }
          .home-newsletter-form { flex-direction:column; }
        }
        .whatsapp-btn { position:fixed; bottom:30px; right:30px; z-index:999; width:58px; height:58px; border-radius:50%; background:linear-gradient(135deg,var(--wa),var(--wa-dark)); display:flex; align-items:center; justify-content:center; box-shadow:0 4px 25px rgba(var(--wa-rgb), 0.5); text-decoration:none; font-size:26px; transition:all 0.3s; }
        .whatsapp-btn:hover { transform:scale(1.1); }
        @media (max-width: 1024px) and (min-width: 641px) {
          .slider-hero-inner h1 { font-size: clamp(1.8rem, 3.5vw, 2.4rem); }
        }
        @media(max-width:768px){
          nav{padding:16px 24px;}
          .nav-links{display:none;}
          .nav-links.open{display:flex;flex-direction:column;position:fixed;top:0;left:0;width:100vw;height:100vh;background:var(--bg);align-items:center;justify-content:center;gap:28px;z-index:9999;margin:0;padding:0;}
          .nav-links.open a{font-size:18px;color:var(--ink);}
          .hamburger{display:flex;}
          .home-seo-hero{padding:28px 16px 12px;}
          .home-seo-hero h1{font-size:1.75rem;}
          .home-seo-hero p{font-size:1rem;}
          .slider-hero-inner h1{font-size:clamp(1.6rem,5vw,2rem);}
          .slider-hero-inner p{
            display:block;
            margin:0 0 20px;
            font-size:0.95rem;
            line-height:1.55;
            max-width:100%;
          }
          .slider-hero-btns{flex-direction:column;gap:10px;}
          .slider-btn-primary,.slider-btn-secondary{width:100%;text-align:center;box-sizing:border-box;}
          .trust-bar{grid-template-columns:1fr 1fr;padding:0 16px;}
          .trust-item{border-right:none;border-bottom:1px solid var(--line-warm);}
          .search-wrap{padding:0 16px 16px;}
          .search-bar{padding:5px 5px 5px 16px;}
          .search-input{font-size:14px;}
          .search-btn{padding:10px 16px;font-size:13px;}
          .products-grid{grid-template-columns:repeat(2,1fr);gap:12px;padding:0 12px 16px;}
          .product-info{padding:10px 12px;}
          .product-name{font-size:12px;}
          .product-desc,.product-short-desc{font-size:11px;margin-bottom:8px;}
          .product-short-desc p{font-size:11px;}
          .product-price{font-size:14px;}
          .add-btn{padding:7px 10px;font-size:11px;}
          .badge{font-size:9px;padding:3px 7px;top:6px;right:6px;}
          .view-all-wrap{padding:14px 16px 36px;}
          .hero{padding:36px 16px 44px;}
          .hero-combined-scroll{
            height:380px;
            max-height:380px;
            overflow-x:hidden;
            overflow-y:auto;
            padding:24px 18px 22px;
          }
          .hero-features-wrap{
            margin-top:22px;
            padding-top:22px;
            max-width:none;
          }
          .hero-service-content{font-size:15px;line-height:1.7;}
          .hero-features{grid-template-columns:1fr;}
          .hero-stats{gap:20px;flex-wrap:wrap;margin-top:22px;justify-content:space-around;}
          .features-section{padding:40px 24px 50px;}
          footer{padding:36px 24px;flex-direction:column;text-align:center;}
        }
        @media (max-width: 640px) {
          .hero-combined-scroll {
            height: 360px;
            max-height: 360px;
            padding: 20px 14px 18px;
          }
          .hero-content { max-width: none; }
          .hero-subtitle { max-width: none; }
          .hero-btns { flex-direction: column; }
          .hero-btn-primary, .hero-btn-secondary { width: 100%; text-align: center; box-sizing: border-box; }
          .hero-stats { gap: 16px; }
          .stat-item { min-width: 90px; }
          .stat-num { font-size: 1.6rem; }
        }
      `}</style>

      <Navbar cartCount={cart.length} cta="cart" />

      <div className="page-wrapper">
        <HeroSlider slides={slides}>
          <div className="slider-hero-inner">
            <h1>{formatHeroTitle(topHeroTitle)}</h1>
            <p>{topHeroSubtitle}</p>
            {(heroBtns.primaryShow || heroBtns.secondaryShow) && (
              <div className="slider-hero-btns">
                {heroBtns.primaryShow && (
                  <a href={heroBtns.primaryLink} className="slider-btn-primary">
                    {heroBtns.primaryText} →
                  </a>
                )}
                {heroBtns.secondaryShow && (
                  <a href={heroBtns.secondaryLink} className="slider-btn-secondary">
                    {heroBtns.secondaryText}
                  </a>
                )}
              </div>
            )}
          </div>
        </HeroSlider>

        <div className="trust-bar">
          {trustItems.map((item) => (
            <div className="trust-item" key={item.title}>
              <strong>{item.title}</strong>
              <span>{item.sub}</span>
            </div>
          ))}
        </div>

        {/* PRODUCTS GRID */}
        <div className="products-header">
          <div className="products-header-left">
            <span className="section-tag">{featuredTag}</span>
            <h2 className="section-title">{featuredTitle}</h2>
          </div>
          <a href={cmsText(sc, "home_view_all_link", "/products")} className="view-all-link">{cmsText(sc, "home_view_all_label", "View All Products →")}</a>
        </div>

        <div className="search-wrap">
          <div className="search-bar">
            <input
              className="search-input"
              type="text"
              placeholder={cmsText(sc, "home_search_placeholder", "Search products...")}
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSearch()}
            />
            <button className="search-btn" onClick={handleSearch}>🔍 {cmsText(sc, "home_search_btn", "Search")}</button>
          </div>
        </div>

        <div className="products-grid">
          {loading ? (
            <div className="loading">Loading products...</div>
          ) : products.length === 0 ? (
            <div className="loading">No products found.</div>
          ) : (
            products.slice(0, showCount).map((p) => (
              <div className="product-card" key={p.id} style={{cursor:"pointer"}} onClick={()=>router.push(`/products/${p.slug || p.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`)}>
                <div className="product-image">
                  {p.badge && (
                    <span className={`badge ${p.badge==="BEST VALUE"?"gold":p.badge==="NEW"?"new":p.badge==="BUNDLE"?"bundle":""}`}>
                      {p.badge}
                    </span>
                  )}
                  {(() => {
                    const t = normalizeProductType(p.product_type);
                    if (t === "physical") return null;
                    const label = t === "digital"
                      ? CMS_PRODUCT_TYPE_DEFAULTS.product_type_digital_label
                      : CMS_PRODUCT_TYPE_DEFAULTS.product_type_service_label;
                    return <span className="badge" data-product-type={t} style={{ top: p.badge ? 40 : 12 }}>{label}</span>;
                  })()}
                  {p.image ? (
                    <SmartImage
                      src={p.image}
                      alt={p.name}
                      fill
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                      style={{ objectFit: "cover" }}
                    />
                  ) : (
                    <div className="image-placeholder">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                        <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/>
                        <polyline points="21 15 16 10 5 21"/>
                      </svg>
                      <span>Product Image</span>
                    </div>
                  )}
                </div>
                <div className="product-info">
                  <div className="product-name">{p.name}</div>
                  <div
                    className="product-short-desc"
                    dangerouslySetInnerHTML={{
                      __html: fixContentLinkRels(
                        xss(
                          p.short_description || p.description || "",
                          cardDescXss
                        )
                      ),
                    }}
                  />
                  <div className="product-footer">
                    <div className="product-price">{formatPrice(p.price)}</div>
                    {(() => {
                      const inCart = cart.some(i => i.id === p.id);
                      const hovering = hoveringId === p.id;
                      return (
                      <button
                        className="add-btn"
                        style={{background: inCart ? (hovering ? "var(--danger)" : "var(--success)") : "var(--inverse-bg)", color: inCart ? undefined : "var(--inverse-fg)", cursor: inCart && !hovering ? "default" : "pointer"}}
                        onMouseEnter={() => inCart && setHoveringId(p.id)}
                        onMouseLeave={() => setHoveringId(null)}
                        onClick={(e) => { e.stopPropagation(); e.preventDefault(); if (inCart) { removeFromCart(p.id); } else { handleAddToCart(p); } }}
                      >
                        {inCart ? (hovering ? "Remove" : "Added") : "Add"}
                      </button>
                      );
                    })()}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="view-all-wrap">
          <a href={cmsText(sc, "home_view_all_link", "/products")} className="view-all-btn">{cmsText(sc, "home_view_all_label", "View All Products →")}</a>
        </div>

        {/* HERO — DARK section */}
        {/* HERO — DARK section */}
        <div className="hero-outer">
          <div className="hero">
            <div className="hero-combined">
              <div className="hero-combined-scroll">
                <div className="hero-content">
                  <span className="hero-tag">{heroTag || cmsText(sc, "home_hero_tag", "S&Y · Pakistan")}</span>
                  <h2 className="hero-title">
                    {formatHeroTitle(mainHeroTitle)}
                  </h2>
                  <p className="hero-subtitle">{mainHeroSubtitle}</p>
                  {(heroBtns.primaryShow || heroBtns.secondaryShow) && (
                    <div className="hero-btns">
                      {heroBtns.primaryShow && (
                        <a href={heroBtns.primaryLink} className="hero-btn-primary">{heroBtns.primaryText} →</a>
                      )}
                      {heroBtns.secondaryShow && (
                        <a href={heroBtns.secondaryLink} className="hero-btn-secondary">{heroBtns.secondaryText}</a>
                      )}
                    </div>
                  )}
                </div>
                <div className="hero-features-wrap">
                  {featuresHtml ? (
                    <div
                      className="hero-service-content"
                      dangerouslySetInnerHTML={{
                        __html: fixContentLinkRels(xss(featuresHtml, richContentXss)),
                      }}
                    />
                  ) : (
                    <div className="hero-features feature-list">
                      {featureList.map((item, i) => (
                        <div className="hero-feature-item" key={`${item}-${i}`}>
                          <span className="hero-feature-check" aria-hidden>✓</span>
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="hero-stats">
              {heroStats.map((s, i) => (
                <div className="stat-item" key={`${s.num}-${i}`}>
                  <span className="stat-num">{s.num}</span>
                  <span className="stat-label">{s.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {sectionOn.home_features && (
        <div className="features-outer">
          <div className="features-section">
            <div className="section-tag">✦ {cmsText(sc, "home_features_tag", "Why Choose Us")}</div>
            <h2 className="section-title">{sec.home_features?.title || "Why Choose Us"}</h2>
            <div className="features-grid">
              {(sec.home_features?.items || []).map((f:SectionItem,i:number)=>(
                <div className="feature-item" key={i}>
                  <span className="feature-icon">{f.icon}</span>
                  <div className="feature-title">{f.title}</div>
                  <div className="feature-desc">{f.description}</div>
                </div>
              ))}
            </div>
          </div>
          {sectionOn.home_testimonials && (sec.home_testimonials?.items?.length ?? 0) > 0 && (
            <div className="features-section" style={{paddingTop:0}}>
              <h2 className="section-title" style={{marginBottom:32}}>{sec.home_testimonials!.title || "What Our Customers Say"}</h2>
              <div className="features-grid">
                {sec.home_testimonials!.items!.map((t:SectionItem,i:number)=>(
                  <div className="feature-item" key={i}>
                    <div style={{fontSize:20,marginBottom:8}}>{"⭐".repeat(t.rating||5)}</div>
                    <div className="feature-desc" style={{marginBottom:10}}>{`"${t.text}"`}</div>
                    <div className="feature-title" style={{fontSize:14}}>— {t.name}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        )}

        {news && (
          <div className="home-newsletter">
            <div className="home-newsletter-box">
              <div className="home-newsletter-title">{news.title || "Stay in the Loop"}</div>
              <p className="home-newsletter-sub">{news.subtitle || "Get the latest products, tips and offers delivered to your inbox"}</p>
              {newsletterDone ? (
                <p style={{ color: "var(--inverse-fg)", fontWeight: 600 }}>{cmsText(sc, "home_newsletter_thanks", "Thank you — we will be in touch.")}</p>
              ) : (
                <div className="home-newsletter-form">
                  <input
                    type="email"
                    placeholder={cmsText(sc, "home_newsletter_placeholder", "your@email.com")}
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                  />
                  <button type="button" onClick={submitNewsletter}>{news.button_text || "Subscribe"}</button>
                </div>
              )}
            </div>
          </div>
        )}

        <SiteFooter />
      </div>

    </>
  );
}