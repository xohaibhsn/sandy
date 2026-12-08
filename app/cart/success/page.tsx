"use client";
export const dynamic = 'force-dynamic';
import { useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { formatPrice } from "@/lib/site";
import { useContactConfig } from "@/hooks/useContactConfig";
import SiteFooter from "@/components/SiteFooter";
import { cmsText, useSiteContent } from "@/hooks/useSiteContent";

const styles = `
*, *::before, *::after { margin:0; padding:0; box-sizing:border-box; }
  body { background:var(--bg); color:var(--ink); font-family:var(--font-body); }
  nav { position:fixed; top:0; left:0; right:0; z-index:100; padding:18px 60px; display:flex; align-items:center; justify-content:space-between; background:var(--bg); border-bottom:1px solid var(--line); box-shadow:0 1px 4px rgba(var(--black-rgb), 0.06); }
  .nav-logo { font-family:var(--font-logo); font-size:20px; font-weight:800; color:var(--ink); text-decoration:none; letter-spacing:2px; }
  .nav-links { display:flex; gap:28px; list-style:none; }
  .nav-links a { color:var(--ink); text-decoration:none; font-size:13px; font-weight:500; letter-spacing:1.5px; text-transform:uppercase; }
  @media(max-width:768px){ nav{padding:16px 24px;} .nav-links{gap:18px;} }

  .page { padding-top:100px; min-height:100vh; background:var(--bg); }
  .container { max-width:660px; margin:0 auto; padding:40px 24px 80px; }

  .check-wrapper { display:flex; justify-content:center; margin-bottom:28px; }
  .check-circle { width:90px; height:90px; border-radius:50%; background:linear-gradient(135deg,var(--success),var(--c-22c55e)); display:flex; align-items:center; justify-content:center; animation:popIn 0.5s cubic-bezier(0.34,1.56,0.64,1) both; box-shadow:0 8px 30px rgba(var(--rgb-extra-2), 0.35); }
  .check-circle svg { width:46px; height:46px; stroke:var(--bg); stroke-width:3.5; fill:none; stroke-linecap:round; stroke-linejoin:round; }
  .check-path { stroke-dasharray:60; stroke-dashoffset:60; animation:drawCheck 0.4s ease 0.4s forwards; }
  @keyframes popIn { from{transform:scale(0);opacity:0} to{transform:scale(1);opacity:1} }
  @keyframes drawCheck { to { stroke-dashoffset:0 } }

  .title { font-family:var(--font-display); font-size:clamp(22px,4vw,30px); font-weight:700; color:var(--ink); text-align:center; margin-bottom:8px; }
  .subtitle { color:var(--muted); font-size:15px; text-align:center; line-height:1.7; margin-bottom:24px; }

  .order-id-box { background:var(--brand-50); border:1px solid var(--c-ddd6fe); border-radius:12px; padding:14px 20px; text-align:center; margin-bottom:24px; }
  .order-id-label { font-size:11px; letter-spacing:2px; text-transform:uppercase; color:var(--c-7c3aed); margin-bottom:4px; font-weight:700; }
  .order-id-value { font-family:var(--font-display); font-size:20px; font-weight:700; color:var(--brand-ink); }

  .card { background:var(--bg); border:1px solid var(--line); border-radius:14px; overflow:hidden; margin-bottom:16px; box-shadow:0 2px 8px rgba(var(--black-rgb), 0.04); }
  .card-header { padding:12px 18px; background:var(--surface-3); border-bottom:1px solid var(--line-2); font-size:11px; letter-spacing:2px; text-transform:uppercase; font-weight:700; color:var(--text-4); }
  .card-body { padding:18px; }

  .items-table { width:100%; border-collapse:collapse; }
  .items-table th { font-size:10px; letter-spacing:1.5px; text-transform:uppercase; color:var(--muted-2); font-weight:700; padding:0 0 10px; text-align:left; }
  .items-table th:last-child { text-align:right; }
  .items-table td { padding:9px 0; border-top:1px solid var(--surface-1); font-size:14px; color:var(--ink); vertical-align:middle; }
  .items-table td:last-child { text-align:right; font-weight:600; color:var(--brand-ink); white-space:nowrap; }
  .item-name { font-weight:600; }
  .item-qty { font-size:12px; color:var(--muted-3); margin-top:2px; }

  .breakdown-row { display:flex; justify-content:space-between; align-items:center; padding:7px 0; font-size:14px; border-bottom:1px solid var(--c-f8f8f8); }
  .breakdown-row:last-child { border:none; }
  .breakdown-label { color:var(--muted); }
  .breakdown-value { font-weight:600; color:var(--ink); }
  .breakdown-discount { color:var(--success) !important; }
  .breakdown-total { padding-top:12px !important; border-top:2px solid var(--line) !important; border-bottom:none !important; margin-top:4px; }
  .breakdown-total .breakdown-label { color:var(--ink); font-weight:700; font-size:15px; }
  .breakdown-total .breakdown-value { color:var(--brand-ink) !important; font-size:21px; font-family:var(--font-display); }

  .wa-btn { display:flex; align-items:center; justify-content:center; gap:10px; background:linear-gradient(135deg,var(--wa),var(--wa-dark)); color:var(--inverse-fg) !important; text-decoration:none; padding:15px 28px; border-radius:50px; font-size:14px; font-weight:700; letter-spacing:0.3px; box-shadow:0 4px 20px rgba(var(--wa-rgb), 0.4); transition:all 0.2s; margin-bottom:10px; text-align:center; line-height:1.4; }
  .wa-btn:hover { transform:translateY(-2px); box-shadow:0 6px 28px rgba(var(--wa-rgb), 0.5); }
  .telegram-btn { display:flex; align-items:center; justify-content:center; gap:10px; background:var(--c-229ed9); color:var(--inverse-fg) !important; text-decoration:none; padding:14px 28px; border-radius:50px; font-size:14px; font-weight:700; letter-spacing:0.3px; transition:all 0.2s; margin-bottom:10px; text-align:center; line-height:1.4; }
  .telegram-btn:hover { transform:translateY(-2px); }
  .wa-optional { font-size:11px; color:var(--muted-3); text-align:center; margin-bottom:24px; line-height:1.5; }

  .track-btn { display:block; text-align:center; background:var(--inverse-bg); color:var(--inverse-fg) !important; text-decoration:none; padding:14px 28px; border-radius:9px; font-size:13px; font-weight:700; letter-spacing:1.5px; text-transform:uppercase; transition:all 0.2s; }
  .track-btn:hover { background:var(--brand); transform:translateY(-1px); }

  footer { background:var(--inverse-bg); padding:40px 60px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px; }
  .footer-logo { font-family:var(--font-display); font-size:16px; font-weight:800; color:var(--inverse-fg); }
  .footer-copy { font-size:12px; color:rgba(var(--white-rgb), 0.4); }
  @media(max-width:768px){ footer{padding:32px 24px;flex-direction:column;text-align:center;} }
`;

interface OrderSnapshot {
  orderId: string;
  items: { id: string; name: string; price: number; qty: number }[];
  subtotal: number;
  shipping: number;
  vatAmount: number;
  /** Label stored with the order at placement (from /api/orders response). */
  taxLabel?: string | null;
  discountAmount: number;
  grandTotal: number;
  couponApplied: { code: string } | null;
  form: { name: string; email: string; phone: string; address: string; city: string; postcode: string; notes: string };
  paymentMethod: string;
  waMessage: string;
}

export default function CartSuccessPage() {
  const [snap, setSnap] = useState<OrderSnapshot | null>(null);
  const [ready, setReady] = useState(false);
  const contact = useContactConfig();
  const sc = useSiteContent();

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('orderSuccess');
      if (raw) setSnap(JSON.parse(raw));
    } catch {}
    setReady(true);
  }, []);

  if (!ready) return null;

  if (!snap) {
    return (
      <>
        <style>{styles}</style>
        <Navbar cta="none" />
        <div className="page">
          <div className="container" style={{ textAlign: 'center', paddingTop: 60 }}>
            <div style={{ fontSize: 52, marginBottom: 16 }}>🛒</div>
            <h2 className="title">No order found</h2>
            <p className="subtitle">It looks like you navigated here directly.</p>
            <Link href="/products" style={{ background: 'var(--brand)', color: 'var(--on-brand)', textDecoration: 'none', padding: '13px 32px', borderRadius: 9, fontWeight: 700, fontSize: 14, display: 'inline-block' }}>Browse Products</Link>
          </div>
        </div>
      </>
    );
  }

  const waUrl = `${contact.whatsappUrl}?text=${encodeURIComponent(snap.waMessage)}`;

  return (
    <>
      <style>{styles}</style>

      <Navbar cta="none" />

      <div className="page">
        <div className="container">

          {/* Animated checkmark */}
          <div className="check-wrapper">
            <div className="check-circle">
              <svg viewBox="0 0 52 52">
                <polyline className="check-path" points="14,27 22,35 38,17" />
              </svg>
            </div>
          </div>

          <h1 className="title">{cmsText(sc, "order_success_title", "Thank you for your order!")}</h1>
          <p className="subtitle">
            {cmsText(sc, "order_success_sub", "Your order has been received and is being processed.")}
          </p>

          {/* Order ID */}
          <div className="order-id-box">
            <div className="order-id-label">Order Reference</div>
            <div className="order-id-value">{snap.orderId}</div>
          </div>

          {/* Items */}
          <div className="card">
            <div className="card-header">Order Items</div>
            <div className="card-body">
              <table className="items-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th style={{ textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {snap.items.map((item, i) => (
                    <tr key={i}>
                      <td>
                        <div className="item-name">{item.name}</div>
                        <div className="item-qty">Qty: {item.qty} &times; {formatPrice(item.price)}</div>
                      </td>
                      <td>{formatPrice(Number(item.price) * Number(item.qty))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cost breakdown */}
          <div className="card">
            <div className="card-header">Cost Breakdown</div>
            <div className="card-body">
              <div className="breakdown-row">
                <span className="breakdown-label">Subtotal</span>
                <span className="breakdown-value">{formatPrice(snap.subtotal)}</span>
              </div>
              <div className="breakdown-row">
                <span className="breakdown-label">Shipping</span>
                <span className="breakdown-value">{snap.shipping === 0 ? 'Free' : formatPrice(snap.shipping)}</span>
              </div>
              <div className="breakdown-row">
                <span className="breakdown-label">{snap.taxLabel || "Tax"}</span>
                <span className="breakdown-value">{formatPrice(snap.vatAmount)}</span>
              </div>
              {snap.couponApplied && snap.discountAmount > 0 && (
                <div className="breakdown-row">
                  <span className="breakdown-label">Discount ({snap.couponApplied.code})</span>
                  <span className="breakdown-value breakdown-discount">&minus;{formatPrice(snap.discountAmount)}</span>
                </div>
              )}
              <div className="breakdown-row breakdown-total">
                <span className="breakdown-label">Grand Total</span>
                <span className="breakdown-value">{formatPrice(snap.grandTotal)}</span>
              </div>
            </div>
          </div>

          {/* Optional WhatsApp CTA */}
          <a href={waUrl} target="_blank" rel="noopener noreferrer" className="wa-btn">
            💬 {cmsText(sc, "order_success_wa", "Need help? Chat with Support via WhatsApp (Optional)")}
          </a>
          {contact.telegramUrl ? (
          <a href={contact.telegramUrl} target="_blank" rel="noopener noreferrer" className="telegram-btn">
            ✈️ Message Telegram {contact.telegram}
          </a>
          ) : null}
          <p className="wa-optional">
            {cmsText(sc, "order_success_wa_note", "This is completely optional — your order is already confirmed and being processed above. Click only if you need immediate assistance.")}
          </p>

          {/* Track order */}
          <a href={cmsText(sc, "order_success_track_link", "/order-tracking")} className="track-btn">{cmsText(sc, "order_success_track", "Track My Order →")}</a>
        </div>
      </div>

      <SiteFooter />
    </>
  );
}
