"use client";
import { useState } from "react";
import Navbar from "@/components/Navbar";
import { useContactConfig } from "@/hooks/useContactConfig";
import { formatPrice } from "@/lib/site";
import SiteFooter from "@/components/SiteFooter";
import { cmsText, useSiteContent } from "@/hooks/useSiteContent";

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
  .nav-cta { background:var(--brand) !important; color:var(--inverse-fg) !important; padding:10px 24px !important; border-radius:30px !important; font-weight:600 !important; }
  .hamburger { display:none; flex-direction:column; gap:5px; cursor:pointer; background:none; border:none; padding:6px; z-index:101; }
  .hamburger span { display:block; width:25px; height:2px; background:var(--ink); border-radius:2px; }
  @media(max-width:768px){
    nav{padding:16px 24px;}
    .nav-links{display:none;}
    .nav-links.open{display:flex;flex-direction:column;position:fixed;top:0;left:0;width:100vw;height:100vh;background:var(--bg);align-items:center;justify-content:center;gap:28px;z-index:9999;margin:0;padding:0;}
    .nav-links.open a{color:var(--ink);}
    .hamburger{display:flex;}
  }
  .page-wrapper { position:relative; z-index:1; padding-top:100px; min-height:100vh; background:var(--bg); }
  .page-header { max-width:800px; margin:0 auto; padding:50px 24px 30px; text-align:center; }
  .section-tag { font-size:12px; letter-spacing:4px; text-transform:uppercase; color:var(--brand-ink); margin-bottom:12px; }
  .page-title { font-family:var(--font-display); font-size:clamp(1.8rem,3vw,2.5rem); font-weight:800; letter-spacing:-0.03em; color:var(--ink); margin-bottom:14px; }
  .page-title span { color:var(--brand-ink); }
  .page-sub { color:var(--text-4); font-size:15px; line-height:1.7; }
  .search-section { max-width:600px; margin:0 auto; padding:30px 24px 0; }
  .search-box { display:flex; gap:12px; }
  .search-input { flex:1; background:var(--bg); border:1px solid var(--line); border-radius:50px; padding:16px 24px; color:var(--ink); font-family:var(--font-body); font-size:15px; outline:none; transition:all 0.2s; }
  .search-input::placeholder { color:var(--muted-3); }
  .search-input:focus { border-color:var(--brand-ink); box-shadow:0 0 0 3px rgba(var(--brand-rgb), 0.1); }
  .search-btn { background:var(--brand); color:var(--inverse-fg); border:none; padding:16px 32px; border-radius:50px; font-size:14px; font-weight:600; cursor:pointer; transition:all 0.2s; white-space:nowrap; }
  .search-btn:hover { background:var(--brand-dark); transform:translateY(-1px); }
  .error-msg { text-align:center; margin-top:20px; color:var(--danger); font-size:14px; }
  .result-section { max-width:700px; margin:40px auto; padding:0 24px; }
  .order-card { background:var(--bg); border:1px solid var(--line); border-radius:16px; overflow:hidden; box-shadow:0 2px 12px rgba(var(--black-rgb), 0.08); animation:fadeInUp 0.5s ease; }
  @keyframes fadeInUp { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
  .order-card-header { padding:24px 28px; border-bottom:1px solid var(--line); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; background:var(--c-f9f7ff); }
  .order-id-label { font-size:11px; letter-spacing:3px; text-transform:uppercase; color:var(--muted); margin-bottom:6px; }
  .order-id-value { font-family:var(--font-display); font-size:20px; font-weight:700; color:var(--ink); }
  .order-status-badge { padding:8px 18px; border-radius:30px; font-size:11px; font-weight:700; letter-spacing:1px; text-transform:uppercase; }
  .status-pending { background:var(--c-fef3c7); border:1px solid rgba(var(--rgb-extra-4), 0.3); color:var(--c-92400e); }
  .status-confirmed { background:var(--brand-100); border:1px solid rgba(var(--brand-rgb), 0.3); color:var(--brand-ink); }
  .status-dispatched { background:var(--c-dbeafe); border:1px solid rgba(var(--rgb-extra-8), 0.3); color:var(--c-1e3a8a); }
  .status-delivered { background:var(--c-dcfce7); border:1px solid rgba(var(--rgb-extra-2), 0.3); color:var(--c-166534); }
  .status-cancelled { background:var(--c-fee2e2); border:1px solid rgba(var(--rgb-extra-3), 0.3); color:var(--danger); }
  .order-card-body { padding:24px 28px; }
  .order-items { margin-bottom:24px; }
  .order-items h4 { font-size:11px; letter-spacing:2px; text-transform:uppercase; color:var(--muted); margin-bottom:14px; font-weight:600; }
  .order-item-row { display:flex; justify-content:space-between; align-items:center; padding:10px 0; border-bottom:1px solid var(--line-2); font-size:14px; }
  .order-item-row:last-child { border:none; }
  .order-item-name { color:var(--ink); font-weight:500; }
  .order-item-price { color:var(--brand-ink); font-weight:700; font-family:var(--font-display); }
  .order-total-row { display:flex; justify-content:space-between; padding:14px 0; border-top:2px solid var(--line); font-size:16px; }
  .order-total-row span:first-child { font-family:var(--font-display); font-weight:700; color:var(--ink); }
  .order-total-row span:last-child { font-family:var(--font-display); font-weight:700; color:var(--brand-ink); font-size:20px; }
  .progress-section { margin-top:24px; }
  .progress-section h4 { font-size:11px; letter-spacing:2px; text-transform:uppercase; color:var(--muted); margin-bottom:20px; font-weight:600; }
  .steps { display:flex; flex-direction:column; gap:0; }
  .step { display:flex; gap:16px; position:relative; }
  .step-left { display:flex; flex-direction:column; align-items:center; width:32px; flex-shrink:0; }
  .step-dot-outer { width:32px; height:32px; border-radius:50%; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
  .step-dot-outer.done { background:var(--brand); }
  .step-dot-outer.active { background:var(--c-f59e0b); animation:pulse 2s ease-in-out infinite; }
  .step-dot-outer.inactive { background:var(--surface-1); border:2px solid var(--line); }
  @keyframes pulse { 0%,100%{box-shadow:0 0 0 0 rgba(var(--rgb-extra-6), 0.4)} 50%{box-shadow:0 0 0 8px rgba(var(--rgb-extra-6), 0)} }
  .step-dot-icon { font-size:14px; }
  .step-line { width:2px; flex:1; min-height:20px; background:var(--line); margin:2px 0; }
  .step-line.done { background:var(--brand); }
  .step-content { padding:4px 0 24px; flex:1; }
  .step-title { font-size:15px; font-weight:600; color:var(--ink); margin-bottom:4px; }
  .step-title.inactive { color:var(--muted-4); }
  .step-desc { font-size:13px; color:var(--muted); line-height:1.5; }
  .step-time { font-size:11px; color:var(--brand-ink); margin-top:4px; }
  .customer-info { background:var(--surface-2); border:1px solid var(--line); border-radius:12px; padding:20px; margin-top:20px; }
  .customer-info h4 { font-size:11px; letter-spacing:2px; text-transform:uppercase; color:var(--muted); margin-bottom:14px; font-weight:600; }
  .info-row { display:flex; justify-content:space-between; padding:7px 0; border-bottom:1px solid var(--line-2); font-size:13px; }
  .info-row:last-child { border:none; }
  .info-row span:first-child { color:var(--muted); }
  .info-row span:last-child { color:var(--ink); font-weight:500; }
  .help-section { max-width:700px; margin:0 auto 80px; padding:0 24px; }
  .help-card { background:var(--inverse-bg); border-radius:16px; padding:28px 32px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px; }
  .help-text h4 { font-family:var(--font-display); font-size:16px; margin-bottom:6px; color:var(--inverse-fg); }
  .help-text p { font-size:13px; color:rgba(var(--white-rgb), 0.7); }
  .wa-btn { background:linear-gradient(135deg,var(--wa),var(--wa-dark)); color:var(--inverse-fg); padding:12px 28px; border-radius:8px; text-decoration:none; font-size:14px; font-weight:600; transition:all 0.2s; }
  .wa-btn:hover { transform:translateY(-1px); }
  footer { background:var(--inverse-bg); padding:40px 60px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px; }
  .footer-logo { font-family:var(--font-display); font-size:16px; font-weight:800; color:var(--inverse-fg); }
  .footer-links { display:flex; gap:20px; list-style:none; flex-wrap:wrap; }
  .footer-links a { color:rgba(var(--white-rgb), 0.6); text-decoration:none; font-size:13px; transition:color 0.2s; }
  .footer-links a:hover { color:var(--inverse-fg); }
  .footer-copy { font-size:12px; color:rgba(var(--white-rgb), 0.4); }
  .whatsapp-btn { position:fixed; bottom:30px; right:30px; z-index:999; width:58px; height:58px; border-radius:50%; background:linear-gradient(135deg,var(--wa),var(--wa-dark)); display:flex; align-items:center; justify-content:center; box-shadow:0 4px 25px rgba(var(--wa-rgb), 0.5); text-decoration:none; font-size:26px; transition:all 0.3s; }
  .whatsapp-btn:hover { transform:scale(1.1); }
  @media(max-width:600px){
    .order-card-header{flex-direction:column;align-items:flex-start;}
    .search-box{flex-direction:column;}
    .search-btn{width:100%;}
    footer{padding:30px 24px;flex-direction:column;text-align:center;}
    .help-card{flex-direction:column;text-align:center;}
  }
`;

type OrderResult = {
  id: string;
  status: "pending" | "confirmed" | "ready_for_pickup" | "dispatched" | "delivered" | "cancelled";
  items: { name: string; price: number; qty: number }[];
  total: number;
  date: string;
  cancelReason?: string;
  /** Stored at order time; label from the order's own tax snapshot when present. */
  vatAmount?: number;
  taxLabel?: string;
  /** Present only when the API returns courier details (shipping enabled + order dispatched manually). */
  courierName?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  /** Delivery ops (migration 0010): present only for pickup orders / own-rider dispatch. */
  fulfilment?: "pickup";
  statusNote?: string;
  pickupPoint?: { name: string; address?: string; hours?: string; mapUrl?: string };
};

/** https-only: never render a link the API (or a tampered response) gave us over any other scheme. */
function safeHttpsUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

const statusSteps = [
  { key: "pending", icon: "🕐", title: "Order Received", desc: "We have received your order and payment receipt." },
  { key: "confirmed", icon: "✅", title: "Payment Verified", desc: "Your payment has been verified and order confirmed." },
  { key: "dispatched", icon: "🚚", title: "Dispatched", desc: "Your order is on its way! Delivery in 2-3 working days." },
  { key: "delivered", icon: "📦", title: "Delivered", desc: "Your order has been delivered. Enjoy!" },
];

const statusOrder = ["pending", "confirmed", "dispatched", "delivered"];

/** Pickup orders never dispatch: pending -> confirmed -> ready for pickup -> picked up. */
const pickupStatusSteps = [
  statusSteps[0],
  statusSteps[1],
  { key: "ready_for_pickup", icon: "📍", title: "Ready for pickup", desc: "Your order is ready to collect from the pickup point." },
  { key: "delivered", icon: "📦", title: "Picked up", desc: "You have collected your order. Enjoy!" },
];

const pickupStatusOrder = ["pending", "confirmed", "ready_for_pickup", "delivered"];

export default function OrderTrackingPage() {
  const [query, setQuery] = useState("");
  const [contactHint, setContactHint] = useState("");
  const [result, setResult] = useState<OrderResult | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [searching, setSearching] = useState(false);
  const contact = useContactConfig();
  const sc = useSiteContent();

  const handleSearch = async () => {
    const trimmed = query.trim();
    const verifier = contactHint.trim();
    if (!trimmed || !verifier) return;
    setSearching(true);
    setResult(null);
    setNotFound(false);
    try {
      const body: { order_id: string; email?: string; phone?: string } = { order_id: trimmed };
      if (verifier.includes("@")) body.email = verifier;
      else body.phone = verifier;

      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (res.ok && data.order) {
        const o = data.order;
        const items = (Array.isArray(data.items) ? data.items : []).map(
          (it: { product_name: string; price: string | number; quantity: number }) => ({
            name: it.product_name,
            price: parseFloat(String(it.price)),
            qty: it.quantity,
          })
        );
        const reasonRaw =
          typeof o.cancel_reason === "string" ? o.cancel_reason.trim() : "";
        setResult({
          id: o.order_id,
          status: o.status,
          items,
          total: parseFloat(String(o.total)),
          date: o.created_at
            ? new Date(o.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
            : "",
          cancelReason: reasonRaw || undefined,
          vatAmount: Number.isFinite(parseFloat(String(o.vat_amount)))
            ? parseFloat(String(o.vat_amount))
            : undefined,
          taxLabel:
            typeof o.tax_label === "string" && o.tax_label.trim() ? o.tax_label.trim() : undefined,
          courierName:
            typeof o.courier_name === "string" && o.courier_name.trim() ? o.courier_name.trim() : undefined,
          trackingNumber:
            typeof o.tracking_number === "string" && o.tracking_number.trim() ? o.tracking_number.trim() : undefined,
          trackingUrl: safeHttpsUrl(o.tracking_url),
          fulfilment: o.fulfilment === "pickup" ? "pickup" : undefined,
          statusNote:
            typeof o.status_label === "string" && o.status_label.trim() ? o.status_label.trim() : undefined,
          pickupPoint:
            o.pickup_point && typeof o.pickup_point === "object" && typeof o.pickup_point.name === "string"
              ? {
                  name: o.pickup_point.name,
                  address: typeof o.pickup_point.address === "string" ? o.pickup_point.address : undefined,
                  hours: typeof o.pickup_point.hours_text === "string" ? o.pickup_point.hours_text : undefined,
                  mapUrl: safeHttpsUrl(o.pickup_point.map_url),
                }
              : undefined,
        });
      } else {
        setNotFound(true);
      }
    } catch {
      setNotFound(true);
    }
    setSearching(false);
  };

  const isPickupResult = result?.fulfilment === "pickup";
  const activeSteps = isPickupResult ? pickupStatusSteps : statusSteps;
  const currentStatusIndex = result
    ? (isPickupResult ? pickupStatusOrder : statusOrder).indexOf(result.status)
    : -1;

  const statusBadgeClass = (status: string) => {
    if (status === "pending") return "order-status-badge status-pending";
    if (status === "confirmed") return "order-status-badge status-confirmed";
    if (status === "dispatched" || status === "ready_for_pickup") return "order-status-badge status-dispatched";
    if (status === "cancelled") return "order-status-badge status-cancelled";
    return "order-status-badge status-delivered";
  };

  const statusLabel = (status: string) => {
    if (status === "ready_for_pickup") return "📍 Ready for pickup";
    if (status === "delivered" && isPickupResult) return "📦 Picked up";
    if (status === "pending") return "⏳ Pending Verification";
    if (status === "confirmed") return "✅ Confirmed";
    if (status === "dispatched") return "🚚 Dispatched";
    if (status === "cancelled") return "Cancelled";
    return "📦 Delivered";
  };

  return (
    <>
      <style>{styles}</style>

      <Navbar cta="shop" shopHref="/" />

      <div className="page-wrapper">
        <div className="page-header">
          <div className="section-tag">✦ {cmsText(sc, "tracking_tag", "Order Tracking")}</div>
          <h1 className="page-title">{cmsText(sc, "tracking_title", "Track Your Order")}</h1>
          <p className="page-sub">{cmsText(sc, "tracking_sub", "Enter your Order ID to check the latest status of your order.")}</p>
        </div>

        <div className="search-section">
          <div className="search-box" style={{ flexDirection: "column", alignItems: "stretch" }}>
            <input
              className="search-input"
              type="text"
              placeholder={cmsText(sc, "tracking_placeholder", "e.g. ORD-1791236751347")}
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSearch()}
              autoComplete="off"
            />
            <input
              className="search-input"
              type="text"
              placeholder="Email or phone used at checkout"
              value={contactHint}
              onChange={e => setContactHint(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSearch()}
              autoComplete="off"
            />
            <button className="search-btn" onClick={handleSearch} disabled={searching} style={{ width: "100%" }}>
              {searching ? "Searching..." : cmsText(sc, "tracking_btn", "Track Order")}
            </button>
          </div>
          {notFound && (
            <p className="error-msg">
              Order not found or the details do not match. Please check your Order ID and the email or phone used at checkout.
            </p>
          )}
        </div>

        {result && (
          <div className="result-section">
            <div className="order-card">
              <div className="order-card-header">
                <div>
                  <div className="order-id-label">Order ID</div>
                  <div className="order-id-value">{result.id}</div>
                </div>
                <div className={statusBadgeClass(result.status)}>{statusLabel(result.status)}</div>
              </div>
              {result.status === "cancelled" && result.cancelReason ? (
                <p
                  data-cancel-reason="1"
                  style={{
                    margin: "0 0 12px",
                    padding: "10px 14px",
                    fontSize: 13,
                    color: "var(--c-7f1d1d)",
                    background: "var(--c-fef2f2)",
                    border: "1px solid var(--c-fecaca)",
                    borderRadius: 10,
                    lineHeight: 1.45,
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                  }}
                >
                  {result.cancelReason}
                </p>
              ) : null}

              {result.statusNote && result.status !== "cancelled" ? (
                <p
                  data-status-note="1"
                  style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, lineHeight: 1.45, wordBreak: "break-word" }}
                >
                  {result.statusNote}
                </p>
              ) : null}

              <div className="order-card-body">
                {/* Items */}
                <div className="order-items">
                  <h4>Items Ordered</h4>
                  {result.items.map((item, i) => (
                    <div className="order-item-row" key={i}>
                      <span className="order-item-name">{item.name} × {item.qty}</span>
                      <span className="order-item-price">{formatPrice(item.price * item.qty)}</span>
                    </div>
                  ))}
                  {result.vatAmount !== undefined && (result.vatAmount > 0 || result.taxLabel) ? (
                    <div className="order-item-row">
                      <span className="order-item-name">{result.taxLabel || "Tax"}</span>
                      <span className="order-item-price">{formatPrice(result.vatAmount)}</span>
                    </div>
                  ) : null}
                  <div className="order-total-row">
                    <span>Total</span>
                    <span>{formatPrice(result.total)}</span>
                  </div>
                </div>

                {/* Courier / tracking number: rendered only when the API returned them (shipping enabled). */}
                {result.courierName || result.trackingNumber ? (
                  <div className="customer-info" data-shipment-info="1" style={{ marginTop: 0, marginBottom: 24 }}>
                    <h4>Shipment</h4>
                    {result.courierName ? (
                      <div className="info-row"><span>Courier</span><span data-courier-name="1">{result.courierName}</span></div>
                    ) : null}
                    {result.trackingNumber ? (
                      <div className="info-row"><span>Tracking number</span><span data-tracking-number="1">{result.trackingNumber}</span></div>
                    ) : null}
                    {result.trackingUrl ? (
                      <div className="info-row">
                        <span>Tracking link</span>
                        <span>
                          <a
                            href={result.trackingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-tracking-link="1"
                            style={{ color: "var(--brand-ink)", fontWeight: 600 }}
                          >
                            Track shipment
                          </a>
                        </span>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {/* Pickup point: rendered only for pickup orders (flag-gated API fields). */}
                {result.fulfilment === "pickup" && result.pickupPoint ? (
                  <div className="customer-info" data-pickup-info="1" style={{ marginTop: 0, marginBottom: 24 }}>
                    <h4>Pickup point</h4>
                    <div className="info-row"><span>Location</span><span data-pickup-name="1">{result.pickupPoint.name}</span></div>
                    {result.pickupPoint.address ? (
                      <div className="info-row"><span>Address</span><span>{result.pickupPoint.address}</span></div>
                    ) : null}
                    {result.pickupPoint.hours ? (
                      <div className="info-row"><span>Hours</span><span>{result.pickupPoint.hours}</span></div>
                    ) : null}
                    {result.pickupPoint.mapUrl ? (
                      <div className="info-row">
                        <span>Map</span>
                        <span>
                          <a href={result.pickupPoint.mapUrl} target="_blank" rel="noopener noreferrer" style={{ color: "var(--brand-ink)", fontWeight: 600 }}>
                            Open map
                          </a>
                        </span>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {/* Progress */}
                <div className="progress-section">
                  <h4>Order Progress</h4>
                  <div className="steps">
                    {activeSteps.map((step, i) => {
                      const isDone = i < currentStatusIndex;
                      const isActive = i === currentStatusIndex;
                      const isInactive = i > currentStatusIndex;
                      const isLast = i === activeSteps.length - 1;
                      return (
                        <div className="step" key={step.key}>
                          <div className="step-left">
                            <div className={`step-dot-outer ${isDone ? "done" : isActive ? "active" : "inactive"}`}>
                              <span className="step-dot-icon">{step.icon}</span>
                            </div>
                            {!isLast && <div className={`step-line ${isDone ? "done" : ""}`} />}
                          </div>
                          <div className="step-content">
                            <div className={`step-title ${isInactive ? "inactive" : ""}`}>{step.title}</div>
                            <div className="step-desc">{step.desc}</div>
                            {(isDone || isActive) && (
                              <div className="step-time">{isActive ? "Current Status" : "Completed"} — {result.date}</div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Help */}
        <div className="help-section" style={{ marginTop: result ? "24px" : "50px" }}>
          <div className="help-card">
            <div className="help-text">
              <h4>{cmsText(sc, "tracking_help_title", "Need Help?")}</h4>
              <p>{cmsText(sc, "tracking_help_sub", "Can't find your order or have a question? Chat with us on WhatsApp.")}</p>
            </div>
            <a href={contact.whatsappUrl} className="wa-btn" target="_blank" rel="noopener noreferrer">
              💬 {cmsText(sc, "tracking_help_btn", "WhatsApp Us")}
            </a>
            {contact.telegramUrl ? (
            <a href={contact.telegramUrl} className="wa-btn" target="_blank" rel="noopener noreferrer" style={{background:"var(--c-229ed9)"}}>
              ✈️ Telegram {contact.telegram}
            </a>
            ) : null}
          </div>
        </div>

        <SiteFooter />
      </div>

    </>
  );
}