"use client";
import { useState, useEffect } from "react";
import Navbar from "@/components/Navbar";
import SiteFooter from "@/components/SiteFooter";
import { useContactConfig } from "@/hooks/useContactConfig";
import { cmsText, useSiteContent } from "@/hooks/useSiteContent";

const styles = `
*, *::before, *::after { margin:0; padding:0; box-sizing:border-box; }
  body { background:var(--bg); color:var(--ink); font-family:var(--font-body); overflow-x:hidden; }

  nav { position:fixed; top:0; left:0; right:0; z-index:100; padding:18px 60px;
    display:flex; align-items:center; justify-content:space-between;
    background:var(--bg); border-bottom:1px solid var(--line); box-shadow:0 1px 4px rgba(var(--black-rgb), 0.06); }
  .nav-logo { font-family:var(--font-logo); font-size:20px; font-weight:800; color:var(--ink); text-decoration:none; letter-spacing:2px; }
  .nav-links { display:flex; gap:36px; list-style:none; }
  .nav-links a { color:var(--ink); text-decoration:none; font-size:13px; font-weight:500; letter-spacing:1.5px; text-transform:uppercase; transition:color 0.2s; }
  .nav-links a:hover { color:var(--brand-ink); }
  .nav-cta { background:var(--brand) !important; color:var(--inverse-fg) !important; padding:10px 24px !important; border-radius:30px !important; font-weight:600 !important; }
  .nav-cta:hover { background:var(--brand-dark) !important; }
  .hamburger { display:none; flex-direction:column; gap:5px; cursor:pointer; background:none; border:none; padding:6px; z-index:101; }
  .hamburger span { display:block; width:25px; height:2px; background:var(--ink); border-radius:2px; }
  @media(max-width:768px){
    nav{padding:16px 24px;}
    .nav-links{display:none;}
    .nav-links.open{display:flex;flex-direction:column;position:fixed;top:0;left:0;width:100vw;height:100vh;background:var(--bg);align-items:center;justify-content:center;gap:28px;z-index:9999;margin:0;padding:0;}
    .nav-links.open a{color:var(--ink);font-size:18px;}
    .hamburger{display:flex;}
  }

  .page-wrapper { padding-top:100px; min-height:100vh; background:var(--bg); }

  .page-header { max-width:800px; margin:0 auto; padding:50px 24px 10px; text-align:center; }
  .section-tag { font-size:12px; letter-spacing:4px; text-transform:uppercase; color:var(--brand-ink); margin-bottom:12px; display:block; font-weight:600; }
  .page-title { font-family:var(--font-display); font-size:clamp(1.8rem,3vw,2.5rem); font-weight:800; letter-spacing:-0.03em; color:var(--ink); margin-bottom:14px; }
  .page-title span { color:var(--brand-ink); -webkit-text-fill-color:var(--brand-ink); }
  .page-sub { color:var(--text-4); font-size:15px; line-height:1.7; }

  /* CONTACT CARDS */
  .contact-cards { max-width:900px; margin:50px auto 0; padding:0 24px;
    display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:18px; }
  .contact-card { background:var(--bg); border:1px solid var(--line); border-radius:16px; padding:28px 22px;
    text-align:center; transition:all 0.2s; text-decoration:none; display:block;
    box-shadow:0 2px 8px rgba(var(--black-rgb), 0.05); }
  .contact-card:hover { transform:translateY(-4px); border-color:var(--brand-ink); box-shadow:0 8px 24px rgba(var(--brand-rgb), 0.12); }
  /* Featured WhatsApp card */
  .contact-card-featured { background:var(--brand-50); border:2px solid var(--brand); border-radius:16px; padding:28px 22px;
    text-align:center; transition:all 0.2s; text-decoration:none; display:block;
    box-shadow:0 4px 16px rgba(var(--brand-rgb), 0.15); }
  .contact-card-featured:hover { transform:translateY(-4px); box-shadow:0 10px 28px rgba(var(--brand-rgb), 0.25); }
  .contact-card-featured .contact-card-title { color:var(--brand-ink); }
  .contact-card-featured .contact-card-value { color:var(--ink); font-size:17px; font-weight:800; letter-spacing:0.5px; }
  .contact-card-featured .contact-card-sub { color:var(--brand-ink); font-weight:600; }
  .contact-card-icon { font-size:38px; margin-bottom:12px; display:block; }
  .contact-card-title { font-family:var(--font-display); font-size:15px; font-weight:700; color:var(--brand-ink); margin-bottom:7px; }
  .contact-card-value { font-size:14px; color:var(--brand-ink); font-weight:600; }
  .contact-card-sub { font-size:12px; color:var(--muted-2); margin-top:4px; }

  /* MAIN LAYOUT */
  .contact-layout { max-width:1000px; margin:50px auto 80px; padding:0 24px;
    display:grid; grid-template-columns:1fr 1fr; gap:28px; }

  /* FORM */
  .contact-form-box { background:var(--bg); border:1px solid var(--line); border-radius:18px; padding:34px;
    box-shadow:0 2px 10px rgba(var(--black-rgb), 0.06); }
  .form-title { font-family:var(--font-display); font-size:19px; font-weight:700; color:var(--ink);
    margin-bottom:22px; padding-bottom:14px; border-bottom:1px solid var(--line-2); }
  .form-group { margin-bottom:16px; }
  .form-group label { display:block; font-size:11px; letter-spacing:2px; text-transform:uppercase;
    color:var(--muted); margin-bottom:7px; font-weight:600; }
  .form-group input, .form-group select, .form-group textarea {
    width:100%; background:var(--bg); border:1px solid var(--line);
    border-radius:9px; padding:12px 14px; color:var(--ink); font-family:var(--font-body);
    font-size:14px; transition:all 0.2s; outline:none; }
  .form-group input::placeholder, .form-group textarea::placeholder { color:var(--muted-4); }
  .form-group input:focus, .form-group select:focus, .form-group textarea:focus {
    border-color:var(--brand-ink); box-shadow:0 0 0 3px rgba(var(--brand-rgb), 0.1); }
  .form-group select option { background:var(--bg); color:var(--ink); }
  .form-group textarea { resize:vertical; min-height:120px; }
  .form-row { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
  .hp-field { position:absolute; left:-10000px; top:auto; width:1px; height:1px; overflow:hidden; opacity:0; pointer-events:none; }
  .submit-btn { width:100%; background:var(--brand); color:var(--inverse-fg); border:none; padding:15px;
    border-radius:9px; font-size:15px; font-weight:600; cursor:pointer; transition:all 0.2s; margin-top:6px; }
  .submit-btn:hover { background:var(--brand-dark); transform:translateY(-1px); box-shadow:0 4px 14px rgba(var(--brand-rgb), 0.35); }
  .submit-btn:disabled { opacity:0.5; cursor:not-allowed; transform:none; }

  /* SUCCESS */
  .form-success { text-align:center; padding:40px 20px; }
  .success-icon { font-size:60px; display:block; margin-bottom:16px; animation:popIn 0.5s ease; }
  @keyframes popIn { from{transform:scale(0)} to{transform:scale(1)} }
  .success-title { font-family:var(--font-display); font-size:22px; font-weight:700; color:var(--ink); margin-bottom:10px; }
  .success-sub { color:var(--text-4); font-size:14px; line-height:1.7; }

  /* RIGHT SIDE INFO */
  .contact-info-box { display:flex; flex-direction:column; gap:18px; }
  .info-card { background:var(--bg); border:1px solid var(--line); border-radius:14px; padding:26px;
    box-shadow:0 1px 4px rgba(var(--black-rgb), 0.04); transition:all 0.2s; }
  .info-card:hover { border-color:var(--brand-ink); box-shadow:0 4px 14px rgba(var(--brand-rgb), 0.08); }
  .info-card-header { display:flex; align-items:center; gap:12px; margin-bottom:14px; }
  .info-card-icon { font-size:26px; }
  .info-card-title { font-family:var(--font-display); font-size:15px; font-weight:700; color:var(--brand-ink); }
  .info-card-body { font-size:14px; color:var(--text-4); line-height:1.7; }
  .info-card-body strong { color:var(--ink); display:block; margin-bottom:4px; font-weight:700; }
  .info-card-link { display:inline-block; margin-top:12px; color:var(--brand-ink);
    text-decoration:none; font-size:14px; font-weight:600; transition:color 0.2s; }
  .info-card-link:hover { color:var(--brand-dark); }

  .hours-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px; }
  .hours-row { font-size:13px; }
  .hours-row span:first-child { color:var(--muted-2); display:block; margin-bottom:2px; }
  .hours-row span:last-child { color:var(--ink); font-weight:600; }

  /* FAQ */
  .faq-preview { max-width:1000px; margin:0 auto 80px; padding:0 24px; }
  .faq-title { font-family:var(--font-display); font-size:clamp(20px,3vw,32px); font-weight:700; color:var(--ink); margin-bottom:24px; }
  .faq-title span { color:var(--brand-ink); -webkit-text-fill-color:var(--brand-ink); }
  .faq-list { display:flex; flex-direction:column; gap:10px; }
  .faq-item { background:var(--bg); border:1px solid var(--line); border-radius:12px; overflow:hidden; transition:border-color 0.2s; }
  .faq-item:hover { border-color:var(--brand-ink); }
  .faq-question { padding:17px 20px; cursor:pointer; display:flex; justify-content:space-between;
    align-items:center; font-size:15px; font-weight:600; color:var(--ink); background:var(--surface-3); }
  .faq-question:hover { background:var(--brand-50); }
  .faq-arrow { color:var(--brand-ink); font-size:14px; transition:transform 0.25s; }
  .faq-arrow.open { transform:rotate(180deg); }
  .faq-answer { padding:14px 20px 18px; font-size:14px; color:var(--text-4); line-height:1.7;
    border-top:1px solid var(--line-2); }

  footer { background:var(--inverse-bg); padding:50px 60px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:20px; }
  .footer-logo { font-family:var(--font-display); font-size:17px; font-weight:800; color:var(--inverse-fg); }
  .footer-links { display:flex; gap:24px; list-style:none; flex-wrap:wrap; }
  .footer-links a { color:rgba(var(--white-rgb), 0.6); text-decoration:none; font-size:13px; transition:color 0.2s; }
  .footer-links a:hover { color:var(--inverse-fg); }
  .footer-copy { font-size:12px; color:rgba(var(--white-rgb), 0.4); }

  .whatsapp-btn { position:fixed; bottom:30px; right:30px; z-index:999; width:58px; height:58px;
    border-radius:50%; background:linear-gradient(135deg,var(--wa),var(--wa-dark));
    display:flex; align-items:center; justify-content:center;
    box-shadow:0 4px 25px rgba(var(--wa-rgb), 0.5); text-decoration:none; font-size:26px; transition:all 0.3s; }
  .whatsapp-btn:hover { transform:scale(1.1); }

  @media(max-width:768px){
    .contact-layout{grid-template-columns:1fr;padding:0 16px;}
    .form-row{grid-template-columns:1fr;}
    .contact-cards{padding:0 16px;}
    footer{padding:36px 24px;flex-direction:column;text-align:center;}
  }
`;

const faqs = [
  { q: "How do I place an order?", a: "Browse our products, add items to your cart, fill in your details, and complete checkout with Cash on Delivery, JazzCash, Easypaisa or bank transfer. You'll receive an Order ID to track your order." },
  { q: "How long does delivery take?", a: "We deliver across Pakistan. Most orders arrive within 2–5 working days depending on your city." },
  { q: "How do I pay by JazzCash, Easypaisa or bank transfer?", a: "Select the method at checkout and place your order. Account details are shared afterwards. Transfer the exact amount, enter your payment reference, and optionally upload a receipt." },
  { q: "How can I track my order?", a: "Use your Order ID on our Order Tracking page to check your order status in real time." },
];

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "", website: "" });
  const [submitting, setSubmitting] = useState(false);
  const sc = useSiteContent();
  const contact = useContactConfig();
  const [liveFaqs, setLiveFaqs] = useState<{ q: string; a: string }[]>(faqs);

  useEffect(() => {
    fetch("/api/faqs")
      .then((r) => r.json())
      .then((d) => {
        if (!Array.isArray(d) || d.length === 0) return;
        setLiveFaqs(d.slice(0, 5).map((f: { question: string; answer: string }) => ({ q: f.question, a: f.answer })));
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async () => {
    if (!form.name || !form.email || !form.message) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success || res.ok) setSubmitted(true);
      else alert('Failed to send message. Please try WhatsApp instead.');
    } catch {
      alert('Failed to send message. Please try WhatsApp instead.');
    }
    setSubmitting(false);
  };

  return (
    <>
      <style>{styles}</style>

      <Navbar cta="shop" shopHref="/" />

      <div className="page-wrapper">
        <div className="page-header">
          <div className="section-tag">✦ {cmsText(sc, "contact_tag", "Get In Touch")}</div>
          <h1 className="page-title">{cmsText(sc, "contact_title", "Contact Us")}</h1>
          <p className="page-sub">{cmsText(sc, "contact_subtitle", "Have a question or need help? We're here for you — reach out anytime.")}</p>
        </div>

        {/* CONTACT CARDS */}
        <div className="contact-cards">
          <a href={contact.whatsappUrl} className="contact-card-featured" target="_blank" rel="noopener noreferrer">
            <span className="contact-card-icon">💬</span>
            <div className="contact-card-title">{cmsText(sc, "contact_wa_title", "WhatsApp")}</div>
            <div className="contact-card-value">{contact.phone}</div>
            <div className="contact-card-sub">✦ {cmsText(sc, "contact_wa_sub", "Fastest response")}</div>
          </a>
          {contact.telegramUrl ? (
          <a href={contact.telegramUrl} className="contact-card" target="_blank" rel="noopener noreferrer">
            <span className="contact-card-icon">✈️</span>
            <div className="contact-card-title">{cmsText(sc, "contact_tg_title", "Telegram")}</div>
            <div className="contact-card-value">{contact.telegram}</div>
            <div className="contact-card-sub">{cmsText(sc, "contact_tg_sub", "Message us anytime")}</div>
          </a>
          ) : null}
          <a href={`mailto:${contact.email}`} className="contact-card">
            <span className="contact-card-icon">📧</span>
            <div className="contact-card-title">{cmsText(sc, "contact_email_title", "Email")}</div>
            <div className="contact-card-value">{contact.email}</div>
            <div className="contact-card-sub">{cmsText(sc, "contact_email_sub", "Reply within 24 hours")}</div>
          </a>
          <div className="contact-card">
            <span className="contact-card-icon">🕐</span>
            <div className="contact-card-title">{cmsText(sc, "contact_hours_title", "Support Hours")}</div>
            <div className="contact-card-value">{cmsText(sc, "contact_hours", "9AM – 10PM")}</div>
            <div className="contact-card-sub">{cmsText(sc, "contact_hours_sub", "7 days a week")}</div>
          </div>
          <div className="contact-card">
            <span className="contact-card-icon">📍</span>
            <div className="contact-card-title">{cmsText(sc, "contact_address_title", "Based In")}</div>
            <div className="contact-card-value">{cmsText(sc, "contact_address", "Lahore, Pakistan")}</div>
            <div className="contact-card-sub">{cmsText(sc, "contact_address_sub", "Nationwide delivery")}</div>
          </div>
        </div>

        {/* FORM + INFO */}
        <div className="contact-layout">
          {/* FORM */}
          <div className="contact-form-box">
            {submitted ? (
              <div className="form-success">
                <span className="success-icon">✅</span>
                <div className="success-title">{cmsText(sc, "contact_success_title", "Message Sent!")}</div>
                <p className="success-sub">{cmsText(sc, "contact_success_sub", "Thank you for reaching out. We'll get back to you within 24 hours. For urgent queries, please WhatsApp us directly.")}</p>
              </div>
            ) : (
              <>
                <div className="form-title">{cmsText(sc, "contact_form_title", "Send Us a Message")}</div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Your Name *</label>
                    <input type="text" placeholder="John Smith" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Email *</label>
                    <input type="email" placeholder="john@example.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Phone / WhatsApp</label>
                    <input type="tel" placeholder="03XX XXXXXXX" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Subject</label>
                    <select value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })}>
                      <option value="">Select a topic</option>
                      <option>Order Query</option>
                      <option>Payment Issue</option>
                      <option>Product Question</option>
                      <option>Technical Support</option>
                      <option>Other</option>
                    </select>
                  </div>
                </div>
                <input
                  type="text"
                  name="website"
                  className="hp-field"
                  value={form.website}
                  onChange={e => setForm({ ...form, website: e.target.value })}
                  aria-hidden="true"
                  tabIndex={-1}
                  autoComplete="off"
                />
                <div className="form-group">
                  <label>Message *</label>
                  <textarea placeholder="How can we help you?" value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} />
                </div>
                <button className="submit-btn" onClick={handleSubmit}
                  disabled={submitting || !form.name || !form.email || !form.message}>
                  {submitting ? 'Sending...' : 'Send Message →'}
                </button>
              </>
            )}
          </div>

          {/* INFO */}
          <div className="contact-info-box">
            <div className="info-card">
              <div className="info-card-header">
                <span className="info-card-icon">💬</span>
                <div className="info-card-title">WhatsApp Support</div>
              </div>
              <div className="info-card-body">
                <strong>Fastest way to reach us</strong>
                Send us a message on WhatsApp for instant support. We typically reply within minutes during business hours.
              </div>
              <a href={contact.whatsappUrl} className="info-card-link" target="_blank" rel="noopener noreferrer">
                Chat Now on WhatsApp →
              </a>
              {contact.telegramUrl ? (
              <>
              <br />
              <a href={contact.telegramUrl} className="info-card-link" target="_blank" rel="noopener noreferrer">
                Message {contact.telegram} on Telegram →
              </a>
              </>
              ) : null}
            </div>

            <div className="info-card">
              <div className="info-card-header">
                <span className="info-card-icon">🕐</span>
                <div className="info-card-title">Support Hours</div>
              </div>
              <div className="info-card-body">
                <div className="hours-grid">
                  <div className="hours-row"><span>Monday – Friday</span><span>9AM – 10PM</span></div>
                  <div className="hours-row"><span>Saturday</span><span>10AM – 8PM</span></div>
                  <div className="hours-row"><span>Sunday</span><span>11AM – 6PM</span></div>
                  <div className="hours-row"><span>Bank Holidays</span><span>Limited hours</span></div>
                </div>
              </div>
            </div>

            <div className="info-card">
              <div className="info-card-header">
                <span className="info-card-icon">📦</span>
                <div className="info-card-title">Track Your Order</div>
              </div>
              <div className="info-card-body">
                Already placed an order? Use your Order ID to check your delivery status in real time.
              </div>
              <a href="/order-tracking" className="info-card-link">Track Order →</a>
            </div>
          </div>
        </div>

        {/* FAQ */}
        <div className="faq-preview">
          <div className="section-tag">✦ Quick Answers</div>
          <h2 className="faq-title">Frequently Asked <span>Questions</span></h2>
          <div className="faq-list">
            {liveFaqs.map((faq, i) => (
              <div className="faq-item" key={i}>
                <div className="faq-question" onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                  <span>{faq.q}</span>
                  <span className={`faq-arrow ${openFaq === i ? "open" : ""}`}>▼</span>
                </div>
                {openFaq === i && <div className="faq-answer">{faq.a}</div>}
              </div>
            ))}
          </div>
        </div>

        <SiteFooter />
      </div>

    </>
  );
}