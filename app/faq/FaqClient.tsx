"use client";
import { useState } from "react";
import Navbar from "@/components/Navbar";
import { useContactConfig } from "@/hooks/useContactConfig";
import SiteFooter from "@/components/SiteFooter";
import { cmsText, useSiteContent } from "@/hooks/useSiteContent";

const styles = `
*, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }
body { background:var(--bg); color:var(--ink); font-family:var(--font-body); overflow-x:hidden; }
  nav { position:fixed; top:0; left:0; right:0; z-index:100; padding:18px 60px; display:flex; align-items:center; justify-content:space-between; background:var(--bg); border-bottom:1px solid var(--line); }
  .nav-logo { font-family:var(--font-logo); font-size:20px; font-weight:800; color:var(--ink); text-decoration:none; letter-spacing:2px; }
  .nav-links { display:flex; gap:36px; list-style:none; }
  .nav-links a { color:var(--ink); text-decoration:none; font-size:13px; font-weight:500; letter-spacing:1.5px; text-transform:uppercase; transition:color 0.3s; }
  .nav-links a:hover { color:var(--brand-ink); }
  .nav-cta { background:var(--brand) !important; color:var(--inverse-fg) !important; padding:10px 24px !important; border-radius:30px !important; font-weight:600 !important; }
  .hamburger { display:none; flex-direction:column; gap:5px; cursor:pointer; background:none; border:none; padding:5px; z-index:101; }
  .hamburger span { display:block; width:25px; height:2px; background:var(--ink); border-radius:2px; }
  @media(max-width:768px){
    nav{padding:16px 24px;}
    .nav-links{display:none;}
    .nav-links.open{display:flex;flex-direction:column;position:fixed;top:0;left:0;width:100vw;height:100vh;background:var(--bg);align-items:center;justify-content:center;gap:28px;z-index:9999;margin:0;padding:0;}
    .hamburger{display:flex;}
  }
  .page-wrapper { position:relative; z-index:1; padding-top:100px; min-height:100vh; background:var(--bg); }
  .page-header { max-width:800px; margin:0 auto; padding:50px 24px 40px; text-align:center; }
  .section-tag { font-size:12px; letter-spacing:4px; text-transform:uppercase; color:var(--brand-ink); margin-bottom:12px; }
  .page-title { font-family:var(--font-display); font-size:clamp(1.8rem,3vw,2.5rem); font-weight:800; letter-spacing:-0.03em; color:var(--ink); margin-bottom:14px; }
  .page-title span { color:var(--brand-ink); -webkit-text-fill-color:var(--brand-ink); }
  .page-sub { color:var(--text-4); font-size:15px; line-height:1.7; }
  .faq-categories { max-width:900px; margin:0 auto; padding:0 24px 40px; display:flex; gap:12px; flex-wrap:wrap; justify-content:center; }
  .cat-btn { padding:8px 22px; border-radius:30px; font-size:13px; font-weight:500; cursor:pointer; transition:all 0.2s; border:1px solid var(--line); background:var(--surface-1); color:var(--ink); }
  .cat-btn:hover { border-color:var(--brand-ink); color:var(--brand-ink); }
  .cat-btn.active { background:var(--brand); color:var(--inverse-fg) !important; border-color:transparent; }
  .faq-section { max-width:800px; margin:0 auto; padding:0 24px; }
  .faq-group { margin-bottom:40px; }
  .faq-group-title { font-family:var(--font-display); font-size:16px; font-weight:700; color:var(--ink); margin-bottom:16px; padding-bottom:10px; border-bottom:2px solid var(--line); }
  .faq-list { display:flex; flex-direction:column; gap:8px; }
  .faq-item { background:var(--bg); border:1px solid var(--line); border-radius:12px; overflow:hidden; transition:all 0.2s; }
  .faq-item:hover { border-color:var(--brand-ink); }
  .faq-item.open { border-color:var(--brand-ink); box-shadow:0 2px 8px rgba(var(--brand-rgb), 0.1); }
  .faq-question { padding:18px 22px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; gap:16px; background:var(--bg); }
  .faq-item.open .faq-question { background:var(--c-f9f7ff); }
  .faq-question-text { font-size:15px; font-weight:600; color:var(--ink); }
  .faq-arrow { color:var(--brand-ink); font-size:18px; transition:transform 0.25s; flex-shrink:0; }
  .faq-arrow.open { transform:rotate(180deg); }
  .faq-answer { max-height:0; overflow:hidden; transition:max-height 0.3s ease, padding 0.3s; }
  .faq-item.open .faq-answer { max-height:400px; padding:0 22px 18px; }
  .faq-answer-text { font-size:14px; color:var(--text-3); line-height:1.8; padding-top:12px; border-top:1px solid var(--line); }
  .help-section { max-width:800px; margin:50px auto 80px; padding:0 24px; }
  .help-box { background:var(--inverse-bg); border-radius:16px; padding:50px 40px; text-align:center; }
  .help-title { font-family:var(--font-display); font-size:clamp(20px,3vw,28px); font-weight:700; color:var(--inverse-fg); margin-bottom:12px; }
  .help-sub { color:rgba(var(--white-rgb), 0.7); font-size:15px; margin-bottom:30px; }
  .help-btns { display:flex; gap:16px; justify-content:center; flex-wrap:wrap; }
  .btn-whatsapp { background:linear-gradient(135deg,var(--wa),var(--wa-dark)); color:var(--inverse-fg); padding:14px 32px; border-radius:8px; text-decoration:none; font-size:14px; font-weight:600; transition:all 0.2s; }
  .btn-telegram { background:var(--c-229ed9); color:var(--inverse-fg); padding:14px 32px; border-radius:8px; text-decoration:none; font-size:14px; font-weight:600; transition:all 0.2s; }
  .btn-contact { background:transparent; color:var(--inverse-fg); padding:14px 32px; border-radius:8px; text-decoration:none; font-size:14px; font-weight:600; border:2px solid rgba(var(--white-rgb), 0.4); transition:all 0.2s; }
  .btn-contact:hover { border-color:var(--inverse-fg); }
  footer { background:var(--inverse-bg); padding:40px 60px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px; }
  .footer-logo { font-family:var(--font-display); font-size:16px; font-weight:800; color:var(--inverse-fg); }
  .footer-links { display:flex; gap:20px; list-style:none; flex-wrap:wrap; }
  .footer-links a { color:rgba(var(--white-rgb), 0.6); text-decoration:none; font-size:13px; transition:color 0.2s; }
  .footer-links a:hover { color:var(--inverse-fg); }
  .footer-copy { font-size:12px; color:rgba(var(--white-rgb), 0.4); }
  .whatsapp-btn { position:fixed; bottom:30px; right:30px; z-index:999; width:58px; height:58px; border-radius:50%; background:linear-gradient(135deg,var(--wa),var(--wa-dark)); display:flex; align-items:center; justify-content:center; box-shadow:0 4px 25px rgba(var(--wa-rgb), 0.5); text-decoration:none; font-size:26px; transition:all 0.3s; }
  .loading-state { text-align:center; padding:60px 24px; color:var(--muted); }
  @media(max-width:768px){ .help-box{padding:36px 24px;} footer{padding:30px 24px;flex-direction:column;text-align:center;} }
`;

export interface FaqItem {
  id: number;
  question: string;
  answer: string;
  category: string;
  sort_order: number;
}

export default function FaqClient({ faqs }: { faqs: FaqItem[] }) {
  const [activeCategory, setActiveCategory] = useState("All");
  const [openItem, setOpenItem] = useState<number | null>(null);
  const contact = useContactConfig();
  const sc = useSiteContent();

  const toggle = (id: number) => setOpenItem(openItem === id ? null : id);
  const categories = ["All", ...Array.from(new Set(faqs.map(f => f.category)))];
  const filteredFaqs = activeCategory === "All" ? faqs : faqs.filter(f => f.category === activeCategory);
  const groupedFaqs: Record<string, FaqItem[]> = {};
  filteredFaqs.forEach(f => { if (!groupedFaqs[f.category]) groupedFaqs[f.category] = []; groupedFaqs[f.category].push(f); });

  return (
    <>
      <style>{styles}</style>

      <Navbar cta="shop" shopHref="/" />

      <div className="page-wrapper">
        <div className="page-header">
          <div className="section-tag">✦ {cmsText(sc, "faq_tag", "Help Centre")}</div>
          <h1 className="page-title">{cmsText(sc, "faq_title", "Frequently Asked Questions")}</h1>
          <p className="page-sub">{cmsText(sc, "faq_subtitle", "Find answers to the most common questions about our products and services.")}</p>
        </div>

        {/* Category filters */}
        <div className="faq-categories">
          {categories.map(cat => (
            <button key={cat} className={`cat-btn ${activeCategory === cat ? "active" : ""}`} onClick={() => setActiveCategory(cat)}>
              {cat}
            </button>
          ))}
        </div>

        <div className="faq-section">
          {faqs.length === 0 ? (
            <div className="loading-state">No FAQs available yet.</div>
          ) : (
            Object.entries(groupedFaqs).map(([category, items]) => (
              <div className="faq-group" key={category}>
                {activeCategory === "All" && <div className="faq-group-title">{category}</div>}
                <div className="faq-list">
                  {items.map(faq => (
                    <div key={faq.id} className={`faq-item ${openItem === faq.id ? "open" : ""}`}>
                      <div className="faq-question" onClick={() => toggle(faq.id)}>
                        <span className="faq-question-text">{faq.question}</span>
                        <span className={`faq-arrow ${openItem === faq.id ? "open" : ""}`}>▼</span>
                      </div>
                      <div className="faq-answer">
                        <div className="faq-answer-text">{faq.answer}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="help-section">
          <div className="help-box">
            <h2 className="help-title">{cmsText(sc, "faq_help_title", "Still Need Help?")}</h2>
            <p className="help-sub">{cmsText(sc, "faq_help_sub", "Can't find the answer you're looking for? Our team is happy to help.")}</p>
            <div className="help-btns">
              <a href={contact.whatsappUrl} className="btn-whatsapp" target="_blank" rel="noopener noreferrer">
                💬 {cmsText(sc, "faq_btn_whatsapp", "WhatsApp Us")}
              </a>
              {contact.telegramUrl ? (
              <a href={contact.telegramUrl} className="btn-telegram" target="_blank" rel="noopener noreferrer">
                ✈️ {cmsText(sc, "faq_btn_telegram", "Telegram")} {contact.telegram}
              </a>
              ) : null}
              <a href="/contact" className="btn-contact">📧 {cmsText(sc, "faq_btn_contact", "Contact Form")}</a>
            </div>
          </div>
        </div>

        <SiteFooter />
      </div>

    </>
  );
}
