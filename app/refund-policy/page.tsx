"use client";
import Navbar from "@/components/Navbar";
import SiteFooter from "@/components/SiteFooter";
import { useContactConfig } from "@/hooks/useContactConfig";
import { cmsText, useSiteContent } from "@/hooks/useSiteContent";
import { LEGAL_DEFAULT_HTML, renderLegalBody } from "@/lib/legalContent";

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
  .hamburger span { display:block; width:25px; height:2px; background:var(--ink); }
  @media(max-width:768px){
    nav{padding:16px 24px;}
    .nav-links{display:none;}
    .nav-links.open{display:flex;flex-direction:column;position:fixed;top:0;left:0;width:100vw;height:100vh;background:var(--bg);align-items:center;justify-content:center;gap:28px;z-index:9999;margin:0;padding:0;}
    .hamburger{display:flex;}
  }
  .page-wrapper { position:relative; z-index:1; padding-top:100px; min-height:100vh; }
  .page-header { max-width:800px; margin:0 auto; padding:50px 24px 40px; text-align:center; }
  .section-tag { font-size:12px; letter-spacing:4px; text-transform:uppercase; color:var(--brand-ink); margin-bottom:12px; }
  .page-title { font-family:var(--font-display); font-size:clamp(1.8rem,3vw,2.5rem); font-weight:800; letter-spacing:-0.03em; color:var(--ink); margin-bottom:14px; }
  .page-title span { color:var(--brand-ink); -webkit-text-fill-color:var(--brand-ink); }
  .last-updated { color:var(--muted); font-size:13px; }

  /* SUMMARY CARDS */
  .summary-cards { max-width:900px; margin:0 auto; padding:0 24px 50px;
    display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:16px; }
  .summary-card { background:var(--bg);
    border:1px solid rgba(var(--accent-glow-rgb), 0.2); border-radius:16px; padding:24px 20px; text-align:center; }
  .summary-card-icon { font-size:32px; margin-bottom:10px; display:block; }
  .summary-card-title { font-family:var(--font-display); font-size:14px; font-weight:700; color:var(--ink); margin-bottom:6px; }
  .summary-card-text { font-size:13px; color:var(--text-4); line-height:1.6; }

  .content-layout { max-width:900px; margin:0 auto; padding:0 24px 80px; display:grid; grid-template-columns:220px 1fr; gap:40px; align-items:start; }
  .toc { position:sticky; top:110px; background:var(--bg); border:1px solid rgba(var(--accent-glow-rgb), 0.2); border-radius:16px; padding:24px; }
  .toc-title { font-family:var(--font-display); font-size:13px; font-weight:700; color:var(--brand-ink); letter-spacing:2px; text-transform:uppercase; margin-bottom:16px; }
  .toc-list { list-style:none; display:flex; flex-direction:column; gap:8px; }
  .toc-list a { color:var(--text-4); text-decoration:none; font-size:13px; line-height:1.5; display:block; padding:4px 0 4px 10px; border-left:2px solid transparent; transition:all 0.2s; }
  .toc-list a:hover { color:var(--brand-ink); border-left-color:var(--brand-ink); }
  .policy-section { margin-bottom:40px; scroll-margin-top:120px; }
  .policy-section h2 { font-family:var(--font-display); font-size:20px; font-weight:700; color:var(--ink); margin-bottom:16px; padding-bottom:10px; border-bottom:1px solid var(--line); }
  .policy-section p { font-size:14px; color:var(--text-2); line-height:1.9; margin-bottom:14px; }
  .policy-section ul { padding-left:20px; margin-bottom:14px; }
  .policy-section ul li { font-size:14px; color:var(--text-2); line-height:1.9; margin-bottom:6px; }
  .policy-section ul li::marker { color:var(--brand-ink); }
  .policy-section ol { padding-left:20px; margin-bottom:14px; }
  .policy-section ol li { font-size:14px; color:var(--text-2); line-height:1.9; margin-bottom:6px; }
  .policy-section ol li::marker { color:var(--brand-ink); }
  .policy-section li p { margin:0; }
  .policy-section blockquote { background:var(--brand-100); border:1px solid rgba(var(--brand-rgb), 0.25); border-radius:12px; padding:18px 20px; margin:0 0 16px; }
  .policy-section blockquote p { margin-bottom:0; color:var(--text-3); }
  .policy-section a { color:var(--brand-ink); }
  .highlight-box { background:var(--brand-100); border:1px solid rgba(var(--brand-rgb), 0.25); border-radius:12px; padding:18px 20px; margin-bottom:16px; }
  .highlight-box p { margin-bottom:0; color:var(--text-3); }
  .warning-box { background:var(--c-fef3c7); border:1px solid rgba(var(--rgb-extra-4), 0.3); border-radius:12px; padding:18px 20px; margin-bottom:16px; }
  .warning-box p { margin-bottom:0; color:var(--c-92400e); }

  /* CTA */
  .contact-cta { max-width:900px; margin:0 auto 80px; padding:0 24px; }
  .cta-box { background:linear-gradient(135deg,rgba(var(--rgb-extra-9), 0.3),rgba(var(--accent-glow-rgb), 0.15));
    border:1px solid rgba(var(--accent-glow-rgb), 0.3); border-radius:24px; padding:50px 40px; text-align:center; }
  .cta-title { font-family:var(--font-display); font-size:clamp(20px,2.5vw,28px); font-weight:700; color:var(--ink); margin-bottom:12px; }
  .cta-sub { color:var(--text-4); font-size:14px; margin-bottom:28px; }
  .cta-btns { display:flex; gap:14px; justify-content:center; flex-wrap:wrap; }
  .btn-wa { background:linear-gradient(135deg,var(--wa),var(--wa-dark)); color:var(--ink); padding:13px 30px; border-radius:50px; text-decoration:none; font-size:14px; font-weight:600; transition:all 0.3s; }
  .btn-wa:hover { box-shadow:0 0 20px rgba(var(--wa-rgb), 0.5); transform:translateY(-2px); }
  .btn-contact { background:transparent; color:var(--brand-100); padding:13px 30px; border-radius:50px; text-decoration:none; font-size:14px; font-weight:600; border:1px solid rgba(var(--accent-glow-rgb), 0.5); transition:all 0.3s; }
  .btn-contact:hover { background:rgba(var(--accent-glow-rgb), 0.15); transform:translateY(-2px); }

  footer { position:relative; z-index:1; padding:40px 60px; border-top:1px solid rgba(var(--accent-glow-rgb), 0.15); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px; }
  .footer-logo { font-family:var(--font-display); font-size:16px; font-weight:800; color:var(--inverse-fg); }
  .footer-links { display:flex; gap:20px; list-style:none; flex-wrap:wrap; }
  .footer-links a { color:rgba(var(--white-rgb), 0.6); text-decoration:none; font-size:13px; transition:color 0.3s; }
  .footer-links a:hover { color:var(--brand-ink); }
  .footer-copy { font-size:12px; color:rgba(var(--white-rgb), 0.3); }
  .whatsapp-btn { position:fixed; bottom:30px; right:30px; z-index:999; width:58px; height:58px; border-radius:50%; background:linear-gradient(135deg,var(--wa),var(--wa-dark)); display:flex; align-items:center; justify-content:center; box-shadow:0 4px 25px rgba(var(--wa-rgb), 0.5); text-decoration:none; font-size:26px; transition:all 0.3s; }
  .whatsapp-btn:hover { transform:scale(1.15); }
  @media(max-width:768px){ .content-layout{grid-template-columns:1fr;} .toc{display:none;} .cta-box{padding:36px 24px;} footer{padding:30px 24px;flex-direction:column;text-align:center;} }
`;

export default function RefundPolicyPage() {
  const contact = useContactConfig();
  const sc = useSiteContent();
  const legal = renderLegalBody(
    cmsText(sc, "refund_content", ""),
    LEGAL_DEFAULT_HTML.refund,
    { email: contact.email, phone: contact.phone },
  );

  return (
    <>
      <style>{styles}</style>
      <Navbar cta="shop" shopHref="/" />

      <div className="page-wrapper">
        <div className="page-header">
          <div className="section-tag">✦ {cmsText(sc, "legal_tag", "Legal")}</div>
          <h1 className="page-title">{cmsText(sc, "refund_title", "Refund Policy")}</h1>
          <p className="last-updated">{cmsText(sc, "refund_updated", "Last updated: 25 November 2026")}</p>
        </div>

        {/* SUMMARY CARDS */}
        <div className="summary-cards">
          {[
            { icon: "📦", title: cmsText(sc, "refund_sum1_title", "Physical Products"), text: cmsText(sc, "refund_sum1_text", "14-day return window from delivery date") },
            { icon: "💳", title: cmsText(sc, "refund_sum2_title", "Prepaid Orders"), text: cmsText(sc, "refund_sum2_text", "Refunds after we confirm the return") },
            { icon: "⚠️", title: cmsText(sc, "refund_sum3_title", "Faulty Items"), text: cmsText(sc, "refund_sum3_text", "Full refund or replacement at no cost") },
            { icon: "🚚", title: cmsText(sc, "refund_sum4_title", "Return Postage"), text: cmsText(sc, "refund_sum4_text", "Customer's responsibility unless item is faulty") },
          ].map((c, i) => (
            <div className="summary-card" key={i}>
              <span className="summary-card-icon">{c.icon}</span>
              <div className="summary-card-title">{c.title}</div>
              <div className="summary-card-text">{c.text}</div>
            </div>
          ))}
        </div>

        <div className="content-layout">
          <aside className="toc">
            <div className="toc-title">Contents</div>
            <ul className="toc-list">
              {legal.toc.map((item) => (
                <li key={item.id}><a href={"#" + item.id}>{item.label}</a></li>
              ))}
            </ul>
          </aside>

          <div className="policy-content cms-legal" dangerouslySetInnerHTML={{ __html: legal.html }} />
        </div>

        {/* CTA */}
        <div className="contact-cta">
          <div className="cta-box">
            <div className="cta-title">{cmsText(sc, "refund_cta_title", "Need Help With a Return?")}</div>
            <p className="cta-sub">{cmsText(sc, "refund_cta_sub", "Our team is here to help. Contact us via WhatsApp for the fastest response.")}</p>
            <div className="cta-btns">
              <a href={contact.whatsappUrl} className="btn-wa" target="_blank" rel="noopener noreferrer">💬 {cmsText(sc, "refund_cta_btn", "WhatsApp Us")}</a>
              {contact.telegramUrl ? (
              <a href={contact.telegramUrl} className="btn-contact" target="_blank" rel="noopener noreferrer">✈️ Telegram {contact.telegram}</a>
              ) : null}
              <a href="/contact" className="btn-contact">📧 Email Us</a>
            </div>
          </div>
        </div>

        <SiteFooter />
      </div>

    </>
  );
}
