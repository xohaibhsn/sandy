"use client";
export const dynamic = 'force-dynamic';
import { useEffect, useRef, useState } from "react";
import { useCart } from "../lib/cartContext";
import Navbar from "@/components/Navbar";
import { useContactConfig } from "@/hooks/useContactConfig";
import {
  PAKISTAN_PROVINCES,
  SITE_URL,
  formatPrice,
} from "@/lib/site";
import SiteFooter from "@/components/SiteFooter";
import { cmsText, useSiteContent } from "@/hooks/useSiteContent";
import PaymentMethodPicker from "@/components/checkout/PaymentMethodPicker";
import CodOtpStep from "@/components/checkout/CodOtpStep";
import AdvanceDeliveryFields from "@/components/checkout/AdvanceDeliveryFields";
import { CUSTOMER_TEXTS } from "@/lib/customerTexts";
import { normaliseEmail, normalisePhone } from "@/lib/customerIdentity";
import { normaliseText } from "@/lib/shippingNormalise";
import { PK_CITIES } from "@/lib/pkLocations";
import {
  checkoutErrorMessage,
  validateCheckoutContact,
  type CheckoutContactField,
} from "@/lib/checkoutValidation";
import {
  CMS_PRODUCT_TYPE_DEFAULTS,
  cartTypeSummary,
} from "@/lib/productTypes";

type PaymentMethod = "cod" | "jazzcash" | "easypaisa" | "bank";

const ALL_PAYMENT_METHODS: readonly PaymentMethod[] = ["cod", "jazzcash", "easypaisa", "bank"];

/** COD-protection eligibility (POST /api/checkout/eligibility). null = unavailable → show everything. */
type Eligibility = {
  allowedMethods: PaymentMethod[];
  otpRequired: boolean;
  advanceDeliveryCharge: number;
  addressRequired: boolean;
};

function parseEligibility(data: Record<string, unknown>): Eligibility | null {
  if (!Array.isArray(data.allowedMethods)) return null;
  const allowed = ALL_PAYMENT_METHODS.filter((m) => (data.allowedMethods as unknown[]).includes(m));
  if (allowed.length === 0) return null;
  const charge = Number(data.advanceDeliveryCharge);
  return {
    allowedMethods: allowed,
    otpRequired: data.otpRequired === true,
    advanceDeliveryCharge: Number.isFinite(charge) && charge > 0 ? charge : 0,
    addressRequired: data.addressRequired !== false,
  };
}

const RECEIPT_TYPE_RE = /^(image\/(jpeg|png|webp|gif)|application\/pdf)$/i;

/** Uploads an advance-delivery receipt. Returns the stored path, or an error message. */
async function uploadAdvanceReceipt(file: File): Promise<{ path: string } | { error: string }> {
  if (!RECEIPT_TYPE_RE.test(file.type)) {
    return { error: "Please upload a JPG, PNG, WEBP, GIF or PDF receipt." };
  }
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const uploadRes = await fetch("/api/upload-receipt", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file: base64, name: file.name }),
  });
  const uploadData = await uploadRes.json().catch(() => ({}));
  if (!uploadRes.ok || !uploadData.path) {
    return {
      error:
        (typeof uploadData.error === "string" && uploadData.error.trim()) ||
        "Receipt upload failed. Please try a JPG, PNG, WEBP, GIF or PDF under 5MB.",
    };
  }
  return { path: String(uploadData.path) };
}

const PAYMENT_OPTIONS: { val: PaymentMethod; label: string; sub: string }[] = [
  { val: "cod", label: "Cash on Delivery (COD)", sub: "Pay in cash when your order arrives" },
  { val: "jazzcash", label: "JazzCash", sub: "Pay via JazzCash and enter your payment reference" },
  { val: "easypaisa", label: "Easypaisa", sub: "Pay via Easypaisa and enter your payment reference" },
  { val: "bank", label: "Bank Transfer", sub: "Transfer to our bank and upload your receipt" },
];

function paymentLabel(method: string): string {
  return PAYMENT_OPTIONS.find((p) => p.val === method)?.label || method;
}

/** Authoritative /api/orders success item (Phase B contract). */
type OrderSuccessSnapshotItem = {
  id: string;
  name: string;
  price: number;
  qty: number;
};

/** Server-computed totals from /api/tax-quote. The browser never computes tax itself. */
type TaxQuote = {
  key: string;
  subtotal: number;
  shipping: number;
  discount: number;
  vat_amount: number;
  total: number;
  tax_label: string;
  prices_include_tax: boolean;
  /** Present only when shipping_enabled = 1 on the server (tax-quote adds the keys). */
  shipping_flag_on: boolean;
  shipping_estimate: string;
  shipping_zone: string;
  /** Additive F-3 fields from tax-quote (shippable after-discount base vs free_min). */
  free_min: number | null;
  free_ship_base: number | null;
  /** Delivery ops (BATCH-17): false only when restrict-to-zones refused the destination. */
  deliverable: boolean;
  deliverable_reason: string;
};

/** Public /api/shipping-locations rows (only returned while the matching flag is on). */
type LocationArea = { id: number; city: string; name: string; parent_id: number | null };
type LocationPoint = {
  id: number;
  name: string;
  city: string;
  address: string;
  hours_text: string | null;
  map_url: string | null;
};

/** Areas of one city flattened depth-first (parents before children) with their depth. */
function flattenAreaTree(areas: LocationArea[]): Array<{ area: LocationArea; depth: number }> {
  const ids = new Set(areas.map((a) => a.id));
  const byParent = new Map<number | null, LocationArea[]>();
  for (const a of areas) {
    const key = a.parent_id !== null && ids.has(a.parent_id) ? a.parent_id : null;
    const list = byParent.get(key) ?? [];
    list.push(a);
    byParent.set(key, list);
  }
  const out: Array<{ area: LocationArea; depth: number }> = [];
  const seen = new Set<number>();
  const walk = (parent: number | null, depth: number) => {
    for (const a of byParent.get(parent) ?? []) {
      if (seen.has(a.id)) continue;
      seen.add(a.id);
      out.push({ area: a, depth });
      walk(a.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

function parseNonNegMoney(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function mapAuthoritativeOrderItems(raw: unknown): OrderSuccessSnapshotItem[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const items: OrderSuccessSnapshotItem[] = [];
  for (const row of raw) {
    if (!row || typeof row !== "object" || Array.isArray(row)) return null;
    const rec = row as Record<string, unknown>;
    const productId = rec.product_id;
    const name = rec.product_name;
    const price = Number(rec.price);
    const qty = rec.quantity;
    if (typeof productId !== "number" && typeof productId !== "string") return null;
    if (typeof name !== "string" || !name.trim()) return null;
    if (!Number.isFinite(price) || price < 0) return null;
    if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1) return null;
    items.push({
      id: String(productId),
      name: name.trim(),
      price,
      qty,
    });
  }
  return items;
}

const CHECKOUT_IDEM_KEY = "sandyCheckoutIdempotencyKey";
const CHECKOUT_RECEIPT_PATH = "sandyCheckoutReceiptPath";
const CHECKOUT_RECEIPT_SIG = "sandyCheckoutReceiptSignature";
const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function normalizeUuidV4(value: string | null | undefined): string {
  if (!value) return "";
  const trimmed = value.trim().toLowerCase();
  return UUID_V4_RE.test(trimmed) ? trimmed : "";
}

function receiptFileSignature(file: File): string {
  return `${file.name}|${file.size}|${file.type}|${file.lastModified}`;
}

const navStyles = `
*, *::before, *::after { margin:0; padding:0; box-sizing:border-box; }
  body { background:var(--bg); color:var(--ink); font-family:var(--font-body); overflow-x:hidden; }

  nav { position:fixed; top:0; left:0; right:0; z-index:100; padding:18px 60px;
    display:flex; align-items:center; justify-content:space-between;
    background:var(--bg); border-bottom:1px solid var(--line); box-shadow:0 1px 4px rgba(var(--black-rgb), 0.06); }
  .nav-logo { font-family:var(--font-logo); font-size:20px; font-weight:800; color:var(--ink); text-decoration:none; letter-spacing:2px; }
  .nav-links { display:flex; gap:36px; list-style:none; }
  .nav-links a { color:var(--ink); text-decoration:none; font-size:13px; font-weight:500; letter-spacing:1.5px; text-transform:uppercase; transition:color 0.2s; }
  .nav-links a:hover { color:var(--brand-ink); }
  .nav-cta { background:var(--brand) !important; color:var(--on-brand) !important; padding:10px 24px !important; border-radius:30px !important; font-weight:600 !important; }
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
  .page-header { max-width:1200px; margin:0 auto; padding:50px 60px 30px; }
  .section-tag { font-size:12px; letter-spacing:4px; text-transform:uppercase; color:var(--brand-ink); margin-bottom:12px; font-weight:600; }
  .page-title { font-family:var(--font-display); font-size:clamp(1.8rem,3vw,2.5rem); font-weight:800; letter-spacing:-0.03em; color:var(--ink); }
  .page-title span { color:var(--brand-ink); -webkit-text-fill-color:var(--brand-ink); }

  /* CART LAYOUT */
  .cart-layout { max-width:1200px; margin:0 auto; padding:0 60px 80px; display:grid; grid-template-columns:1fr 380px; gap:30px; }
  .cart-items { display:flex; flex-direction:column; gap:16px; }

  /* CART EMPTY */
  .cart-empty { text-align:center; padding:70px 40px; background:var(--surface-1); border:1px solid var(--line); border-radius:16px; }
  .cart-empty-icon { font-size:60px; margin-bottom:20px; display:block; }
  .cart-empty h3 { font-family:var(--font-display); font-size:22px; color:var(--ink); margin-bottom:10px; }
  .cart-empty p { color:var(--muted); font-size:14px; margin-bottom:28px; }

  /* CART ITEM */
  .cart-item { display:grid; grid-template-columns:100px 1fr auto; gap:20px; align-items:center; background:var(--bg); border:1px solid var(--line); border-radius:14px; padding:20px; transition:all 0.2s; box-shadow:0 1px 4px rgba(var(--black-rgb), 0.04); }
  .cart-item:hover { border-color:var(--brand-ink); box-shadow:0 4px 14px rgba(var(--brand-rgb), 0.1); }
  .cart-item-image { width:100px; height:100px; border-radius:10px; background:var(--brand-50); border:1px solid var(--c-ddd6fe); display:flex; align-items:center; justify-content:center; font-size:36px; flex-shrink:0; }
  .cart-item-details { flex:1; }
  .cart-item-name { font-family:var(--font-display); font-size:16px; font-weight:700; color:var(--ink); margin-bottom:6px; }
  .cart-item-price { font-size:17px; font-weight:700; color:var(--brand-ink); font-family:var(--font-display); }
  .cart-item-actions { display:flex; flex-direction:column; align-items:flex-end; gap:12px; }
  .qty-control { display:flex; align-items:center; gap:10px; }
  .qty-btn { width:32px; height:32px; border-radius:50%; border:1px solid var(--line); background:var(--surface-1); color:var(--ink); font-size:16px; cursor:pointer; display:flex; align-items:center; justify-content:center; transition:all 0.2s; }
  .qty-btn:hover { background:var(--brand); color:var(--on-brand); border-color:var(--brand-ink); }
  .qty-num { font-size:16px; font-weight:700; color:var(--ink); min-width:20px; text-align:center; }
  .remove-btn { background:none; border:none; color:var(--line-3); font-size:13px; cursor:pointer; transition:color 0.2s; }
  .remove-btn:hover { color:var(--danger); }

  /* ORDER SUMMARY */
  .order-summary { position:sticky; top:100px; height:fit-content; background:var(--bg); border:1px solid var(--line); border-radius:16px; overflow:hidden; box-shadow:0 2px 10px rgba(var(--black-rgb), 0.06); }
  .summary-header { padding:22px 26px; border-bottom:1px solid var(--line-2); background:var(--surface-3); }
  .summary-header h3 { font-family:var(--font-display); font-size:17px; font-weight:700; color:var(--ink); }
  .summary-body { padding:20px 26px; display:flex; flex-direction:column; gap:12px; }
  .summary-row { display:flex; justify-content:space-between; align-items:center; font-size:14px; }
  .summary-row span:first-child { color:var(--muted); }
  .summary-row span:last-child { color:var(--ink); font-weight:500; }
  .summary-divider { border:none; border-top:1px solid var(--line-2); margin:4px 0; }
  .summary-total span:first-child { color:var(--ink) !important; font-weight:700; font-family:var(--font-display); font-size:15px; }
  .summary-total span:last-child { color:var(--brand-ink) !important; font-weight:700; font-family:var(--font-display); font-size:22px; }
  .checkout-btn { margin:0 20px 20px; background:var(--inverse-bg); color:var(--inverse-fg); border:none; padding:15px; border-radius:2px; width:calc(100% - 40px); font-size:13px; font-weight:600; letter-spacing:0.1em; text-transform:uppercase; cursor:pointer; transition:all 0.2s; }
  .checkout-btn:hover { background:var(--text-2); }
  .checkout-btn:disabled { opacity:0.4; cursor:not-allowed; transform:none; }

  /* CHECKOUT */
  .checkout-section { max-width:1200px; margin:0 auto; padding:0 60px 80px; }
  .checkout-grid { display:grid; grid-template-columns:1fr 1fr; gap:28px; }
  .form-section { background:var(--bg); border:1px solid var(--line); border-radius:16px; padding:30px; box-shadow:0 2px 8px rgba(var(--black-rgb), 0.05); }
  .form-section h3 { font-family:var(--font-display); font-size:17px; font-weight:700; color:var(--ink); margin-bottom:22px; padding-bottom:14px; border-bottom:1px solid var(--line-2); }
  .form-group { margin-bottom:16px; }
  .form-group label { display:block; font-size:11px; letter-spacing:2px; text-transform:uppercase; color:var(--muted); margin-bottom:7px; font-weight:600; }
  .form-group input, .form-group textarea, .form-group select { width:100%; background:var(--bg); border:1px solid var(--line); border-radius:9px; padding:11px 14px; color:var(--ink); font-family:var(--font-body); font-size:14px; transition:all 0.2s; outline:none; }
  .form-group input:focus, .form-group textarea:focus, .form-group select:focus { border-color:var(--brand-ink); box-shadow:0 0 0 3px rgba(var(--brand-rgb), 0.1); }
  .form-group input::placeholder, .form-group textarea::placeholder { color:var(--muted-4); }
  .form-group textarea { resize:vertical; min-height:80px; }

  /* PAYMENT */
  .payment-options { display:flex; flex-direction:column; gap:10px; margin-bottom:18px; }
  .payment-option { display:flex; align-items:center; gap:14px; padding:14px 18px; border:1px solid var(--line); border-radius:10px; cursor:pointer; transition:all 0.2s; background:var(--bg); }
  .payment-option:hover { border-color:var(--brand-ink); background:var(--brand-50); }
  .payment-option.selected { border-color:var(--brand-ink); background:var(--brand-50); }
  .payment-option input[type="radio"] { accent-color:var(--brand-ink); width:16px; height:16px; }
  .payment-option-label { font-size:15px; font-weight:600; color:var(--ink); }
  .payment-option-sub { font-size:12px; color:var(--muted-2); margin-top:2px; }

  /* BANK DETAILS */
  .bank-details { background:var(--surface-2); border:1px solid var(--line); border-radius:10px; padding:18px; margin-bottom:18px; }
  .bank-details h4 { font-size:11px; letter-spacing:2px; text-transform:uppercase; color:var(--brand-ink); margin-bottom:12px; font-weight:700; }
  .bank-row { display:flex; justify-content:space-between; padding:7px 0; border-bottom:1px solid var(--line-2); font-size:14px; }
  .bank-row:last-child { border:none; }
  .bank-row span:first-child { color:var(--c-777777); }
  .bank-row span:last-child { color:var(--ink); font-weight:600; }

  /* UPLOAD */
  .upload-area { border:2px dashed var(--line-3); border-radius:10px; padding:28px; text-align:center; cursor:pointer; transition:all 0.2s; position:relative; background:var(--surface-3); }
  .upload-area:hover { border-color:var(--brand-ink); background:var(--brand-50); }
  .upload-area.has-file { border-color:var(--success); background:var(--c-f0fdf4); }
  .upload-icon { font-size:32px; margin-bottom:8px; display:block; }
  .upload-text { font-size:14px; color:var(--muted); }
  .upload-text strong { color:var(--brand-ink); }
  .upload-area input[type="file"] { position:absolute; inset:0; opacity:0; cursor:pointer; width:100%; height:100%; }

  /* PLACE ORDER */
  .place-order-btn { width:100%; background:var(--inverse-bg); color:var(--inverse-fg); border:none; padding:16px; border-radius:2px; font-size:13px; font-weight:700; letter-spacing:0.12em; text-transform:uppercase; cursor:pointer; transition:all 0.2s; margin-top:10px; }
  .place-order-btn:hover { background:var(--brand-dark); transform:translateY(-1px); box-shadow:0 4px 14px rgba(var(--brand-rgb), 0.35); }
  .place-order-btn:disabled { opacity:0.45; cursor:not-allowed; transform:none; }

  /* SUCCESS */
  .success-screen { max-width:600px; margin:60px auto; padding:0 24px 80px; text-align:center; }
  .success-icon { font-size:80px; margin-bottom:24px; display:block; animation:popIn 0.5s ease; }
  @keyframes popIn { from{transform:scale(0)} to{transform:scale(1)} }
  .success-title { font-family:var(--font-display); font-size:32px; font-weight:700; color:var(--ink); margin-bottom:14px; }
  .success-title span { color:var(--brand-ink); }
  .success-sub { color:var(--text-4); font-size:15px; line-height:1.7; margin-bottom:10px; }
  .order-id-box { font-family:var(--font-display); font-size:17px; color:var(--brand-ink); background:var(--brand-50); border:1px solid var(--c-ddd6fe); border-radius:10px; padding:12px 20px; margin:20px 0; display:inline-block; }
  .status-box { background:var(--bg); border:1px solid var(--line); border-radius:14px; padding:22px; margin:24px 0; text-align:left; box-shadow:0 2px 8px rgba(var(--black-rgb), 0.05); }
  .status-step { display:flex; align-items:center; gap:14px; padding:10px 0; border-bottom:1px solid var(--surface-1); }
  .status-step:last-child { border:none; }
  .step-dot { width:10px; height:10px; border-radius:50%; background:var(--line-3); flex-shrink:0; }
  .step-dot.active { background:var(--brand); box-shadow:0 0 8px rgba(var(--brand-rgb), 0.5); }
  .step-dot.inactive { background:var(--line); }
  .step-text strong { color:var(--ink); display:block; margin-bottom:2px; font-size:14px; }
  .step-text span { color:var(--muted-2); font-size:12px; }
  .btn-primary { background:var(--inverse-bg); color:var(--inverse-fg); padding:14px 28px; border-radius:2px; font-size:12px; font-weight:600; letter-spacing:0.1em; text-transform:uppercase; text-decoration:none; transition:all 0.2s; display:inline-block; margin-top:10px; }
  .btn-primary:hover { background:var(--text-2); }

  /* FOOTER */
  footer { background:var(--inverse-bg); padding:50px 60px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:20px; }
  .footer-logo { font-family:var(--font-display); font-size:17px; font-weight:800; color:var(--inverse-fg); }
  .footer-copy { font-size:12px; color:rgba(var(--white-rgb), 0.4); }

  .whatsapp-btn { position:fixed; bottom:30px; right:30px; z-index:999; width:58px; height:58px; border-radius:50%; background:linear-gradient(135deg,var(--wa),var(--wa-dark)); display:flex; align-items:center; justify-content:center; box-shadow:0 4px 25px rgba(var(--wa-rgb), 0.5); text-decoration:none; font-size:26px; transition:all 0.3s; }
  .whatsapp-btn:hover { transform:scale(1.1); }

  @media(max-width:900px){
    .cart-layout{grid-template-columns:1fr;padding:0 24px 60px;}
    .order-summary{position:static;}
    .checkout-grid{grid-template-columns:1fr;}
    .checkout-section{padding:0 24px 60px;}
    .page-header{padding:36px 24px 20px;}
    footer{padding:36px 24px;flex-direction:column;text-align:center;}
  }
  @media(max-width:500px){
    .cart-item{grid-template-columns:70px 1fr auto;gap:12px;padding:14px;}
    .place-order-btn{font-size:14px;padding:14px;}
  }
`;

type Step = "cart" | "checkout" | "success";

export default function CartPage() {
  const { cart, removeFromCart, updateQty, clearCart, total } = useCart();
  const contact = useContactConfig();
  const sc = useSiteContent();
  const [step, setStep] = useState<Step>("cart");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [paymentReference, setPaymentReference] = useState("");
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState("");
  // COD protection (flags-aware). elig stays null until eligibility answers; null = all methods.
  const [elig, setElig] = useState<Eligibility | null>(null);
  const [otpState, setOtpState] = useState<{ phone: string; token: string } | null>(null);
  const [advanceReference, setAdvanceReference] = useState("");
  const [advanceReceiptFile, setAdvanceReceiptFile] = useState<File | null>(null);

  const [form, setForm] = useState({
    name: "", email: "", phone: "", address: "", area: "", city: "", postcode: "", province: "", notes: ""
  });
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<CheckoutContactField, string>>>({});
  const accountsOn = sc?.accounts_enabled === "1";
  const [addressPrefillDone, setAddressPrefillDone] = useState(false);

  // Flag-gated client prefill from the customer's default saved address. No-op when accounts are off.
  useEffect(() => {
    if (!accountsOn || addressPrefillDone) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/account/addresses", { credentials: "include", cache: "no-store" });
        if (!res.ok) {
          if (!cancelled) setAddressPrefillDone(true);
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          addresses?: Array<{
            is_default?: number | boolean;
            full_name?: string;
            phone?: string;
            line1?: string;
            line2?: string;
            city?: string;
            province?: string;
            postcode?: string;
          }>;
        };
        const list = Array.isArray(data.addresses) ? data.addresses : [];
        const preferred =
          list.find((a) => a.is_default === 1 || a.is_default === true) || list[0];
        if (!preferred || cancelled) {
          if (!cancelled) setAddressPrefillDone(true);
          return;
        }
        setForm((prev) => {
          // Only fill empty fields so we never overwrite typing.
          const next = { ...prev };
          if (!next.name && preferred.full_name) next.name = String(preferred.full_name);
          if (!next.phone && preferred.phone) next.phone = String(preferred.phone);
          if (!next.address && preferred.line1) next.address = String(preferred.line1);
          if (!next.area && preferred.line2) next.area = String(preferred.line2);
          if (!next.city && preferred.city) next.city = String(preferred.city);
          if (!next.province && preferred.province) next.province = String(preferred.province);
          if (!next.postcode && preferred.postcode) next.postcode = String(preferred.postcode);
          return next;
        });
      } catch {
        /* ignore — guest checkout unchanged */
      } finally {
        if (!cancelled) setAddressPrefillDone(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [accountsOn, addressPrefillDone]);

  // Coupon state
  const [couponCode, setCouponCode] = useState("");
  const [couponApplied, setCouponApplied] = useState<{code:string;type:string;value:number;discount_amount:number;message:string}|null>(null);
  const [couponError, setCouponError] = useState("");
  const [couponChecking, setCouponChecking] = useState(false);

  // Same-page fallback when sessionStorage is unavailable/blocked.
  const idempotencyKeyRef = useRef("");
  const receiptPathRef = useRef("");
  const receiptSignatureRef = useRef("");

  const getOrCreateCheckoutIdempotencyKey = (): string => {
    try {
      const existing = normalizeUuidV4(sessionStorage.getItem(CHECKOUT_IDEM_KEY));
      if (existing) {
        idempotencyKeyRef.current = existing;
        return existing;
      }
    } catch {
      /* ignore */
    }

    const memoryKey = normalizeUuidV4(idempotencyKeyRef.current);
    if (memoryKey) {
      return memoryKey;
    }

    const key = crypto.randomUUID();
    idempotencyKeyRef.current = key;
    try {
      sessionStorage.setItem(CHECKOUT_IDEM_KEY, key);
    } catch {
      /* ignore — memory fallback remains authoritative for this mount */
    }
    return key;
  };

  const readCachedReceiptPath = (): string => {
    try {
      const stored = sessionStorage.getItem(CHECKOUT_RECEIPT_PATH) || "";
      if (stored) {
        receiptPathRef.current = stored;
        return stored;
      }
    } catch {
      /* ignore */
    }
    return receiptPathRef.current || "";
  };

  const readCachedReceiptSignature = (): string => {
    try {
      const stored = sessionStorage.getItem(CHECKOUT_RECEIPT_SIG) || "";
      if (stored) {
        receiptSignatureRef.current = stored;
        return stored;
      }
    } catch {
      /* ignore */
    }
    return receiptSignatureRef.current || "";
  };

  const cacheReceiptPath = (path: string, signature: string): void => {
    receiptPathRef.current = path;
    receiptSignatureRef.current = signature;
    try {
      sessionStorage.setItem(CHECKOUT_RECEIPT_PATH, path);
      sessionStorage.setItem(CHECKOUT_RECEIPT_SIG, signature);
    } catch {
      /* ignore */
    }
  };

  const clearCheckoutAttemptState = (): void => {
    idempotencyKeyRef.current = "";
    receiptPathRef.current = "";
    receiptSignatureRef.current = "";
    try {
      sessionStorage.removeItem(CHECKOUT_IDEM_KEY);
      sessionStorage.removeItem(CHECKOUT_RECEIPT_PATH);
      sessionStorage.removeItem(CHECKOUT_RECEIPT_SIG);
    } catch {
      /* ignore */
    }
  };

  // Tax + totals come from the server (/api/tax-quote). Until a quote for the CURRENT cart/coupon
  // arrives (or if it fails), tax and total are shown as unavailable and checkout is disabled.
  const [quote, setQuote] = useState<TaxQuote | null>(null);
  const [quoteError, setQuoteError] = useState<{ key: string; message: string } | null>(null);
  // Shipping (BATCH-12): the destination only joins the quote key once the server has reported
  // shipping_enabled = 1 (tax-quote adds shipping_zone / shipping_estimate). With the flag off the key,
  // and therefore the fetch / re-quote behaviour, is exactly what it was before.
  const [shippingFlagOn, setShippingFlagOn] = useState(false);

  // Delivery ops (BATCH-17). Discovered from tax-quote echo keys (shipping_areas_enabled / pickup_enabled)
  // exactly like the shipping flag; while both stay false nothing below renders or joins the quote key.
  const [areasFlagOn, setAreasFlagOn] = useState(false);
  const [pickupFlagOn, setPickupFlagOn] = useState(false);
  const opsOn = areasFlagOn || pickupFlagOn;
  const [locations, setLocations] = useState<{ areas: LocationArea[]; points: LocationPoint[] } | null>(null);
  const [fulfilment, setFulfilment] = useState<"delivery" | "pickup">("delivery");
  const [pickupPointId, setPickupPointId] = useState<number | null>(null);
  const [areaId, setAreaId] = useState<number | null>(null);
  const [otherArea, setOtherArea] = useState(false);

  const pickupPoints = locations?.points ?? [];
  const isPickupSel = pickupFlagOn && fulfilment === "pickup";
  const cartTypes = cartTypeSummary(cart);
  const streetRequired =
    elig != null ? elig.addressRequired : !isPickupSel && !cartTypes.allDigital;
  const cityAreas =
    areasFlagOn && locations && !isPickupSel
      ? locations.areas.filter((a) => normaliseText(a.city) === normaliseText(form.city))
      : [];
  const showAreaSelect = cityAreas.length > 0;
  const areaIdEff = showAreaSelect && !otherArea && cityAreas.some((a) => a.id === areaId) ? areaId : null;
  const otherAreaEff = showAreaSelect && otherArea;
  const pickupPointIdEff = isPickupSel && pickupPoints.some((p) => p.id === pickupPointId) ? pickupPointId : null;
  const areaMissing = showAreaSelect && areaIdEff === null && !otherAreaEff;
  const pickupMissing = isPickupSel && pickupPointIdEff === null;
  const selectedPoint = pickupPoints.find((p) => p.id === pickupPointIdEff) ?? null;
  const cityOptions = areasFlagOn && locations
    ? Array.from(new Set([...locations.areas.map((a) => a.city), ...PK_CITIES.map((c) => c.name)]))
    : [];

  useEffect(() => {
    if (!opsOn) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/shipping-locations", { cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (cancelled || !res.ok) return;
        const areas = (Array.isArray(data.areas) ? data.areas : []).filter(
          (a): a is LocationArea =>
            !!a && typeof a === "object" && typeof (a as LocationArea).id === "number" &&
            typeof (a as LocationArea).name === "string" && typeof (a as LocationArea).city === "string"
        );
        const points = (Array.isArray(data.pickup_points) ? data.pickup_points : []).filter(
          (p): p is LocationPoint =>
            !!p && typeof p === "object" && typeof (p as LocationPoint).id === "number" &&
            typeof (p as LocationPoint).name === "string"
        );
        setLocations({ areas, points });
      } catch {
        /* the cart keeps working with plain city entry */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [opsOn]);

  const quoteKey = JSON.stringify({
    items: cart.map((item) => [item.id, item.qty]),
    coupon: couponApplied?.code ?? null,
    ...(shippingFlagOn ? { dest: [form.city.trim().slice(0, 100), form.province.trim().slice(0, 100)] } : {}),
    ...(opsOn
      ? {
          ops: [
            pickupFlagOn ? fulfilment : "delivery",
            areaIdEff,
            otherAreaEff,
            pickupPointIdEff,
            areasFlagOn,
            pickupFlagOn,
          ],
        }
      : {}),
  });

  useEffect(() => {
    const parsed = JSON.parse(quoteKey) as {
      items: Array<[number, number]>;
      coupon: string | null;
      dest?: [string, string];
      ops?: [string, number | null, boolean, number | null, boolean, boolean];
    };
    if (parsed.items.length === 0) return;
    // Before the server has said shipping is on there is no destination in the key (blank city/province).
    const requestDest: [string, string] = parsed.dest ?? ["", ""];
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/tax-quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: parsed.items.map(([id, qty]) => ({ id, qty })),
            coupon: parsed.coupon,
            city: requestDest[0],
            province: requestDest[1],
            ...(parsed.ops
              ? {
                  ...(parsed.ops[5] ? { fulfilment: parsed.ops[0], pickup_point_id: parsed.ops[3] } : {}),
                  ...(parsed.ops[4] ? { area_id: parsed.ops[1], other_area: parsed.ops[2] } : {}),
                }
              : {}),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (cancelled) return;
        // tax-quote only emits shipping_zone / shipping_estimate while shipping_enabled = 1.
        const flagOn = "shipping_zone" in data || "shipping_estimate" in data;
        const estimateQ = flagOn && typeof data.shipping_estimate === "string" ? data.shipping_estimate.trim() : "";
        const resultKey = JSON.stringify({
          items: parsed.items,
          coupon: parsed.coupon,
          ...(flagOn ? { dest: requestDest } : {}),
          ...(parsed.ops ? { ops: parsed.ops } : {}),
        });
        // tax-quote echoes these only while the matching delivery-ops flag is on.
        const areasQ = data.shipping_areas_enabled === true;
        const pickupQ = data.pickup_enabled === true;
        const subtotalQ = parseNonNegMoney(data.subtotal);
        const shippingQ = parseNonNegMoney(data.shipping);
        const discountQ = parseNonNegMoney(data.discount);
        const vatQ = parseNonNegMoney(data.vat_amount);
        const totalQ = parseNonNegMoney(data.total);
        const label = typeof data.tax_label === "string" ? data.tax_label.trim() : "";
        if (
          res.ok && data.success === true && label &&
          subtotalQ !== null && shippingQ !== null && discountQ !== null && vatQ !== null && totalQ !== null
        ) {
          const freeMinRaw = Number(data.free_min);
          const freeBaseRaw = Number(data.free_ship_base);
          setQuote({
            key: resultKey,
            subtotal: subtotalQ,
            shipping: shippingQ,
            discount: discountQ,
            vat_amount: vatQ,
            total: totalQ,
            tax_label: label,
            prices_include_tax: data.prices_include_tax === true,
            shipping_flag_on: flagOn,
            shipping_estimate: estimateQ,
            shipping_zone: flagOn && typeof data.shipping_zone === "string" ? data.shipping_zone.trim() : "",
            free_min: flagOn && Number.isFinite(freeMinRaw) ? freeMinRaw : null,
            free_ship_base: flagOn && Number.isFinite(freeBaseRaw) ? freeBaseRaw : null,
            deliverable: data.deliverable !== false,
            deliverable_reason:
              typeof data.shipping_unavailable_reason === "string" ? data.shipping_unavailable_reason.trim() : "",
          });
          setShippingFlagOn(flagOn);
          setAreasFlagOn(areasQ);
          setPickupFlagOn(pickupQ);
          setQuoteError(null);
        } else {
          setQuoteError({
            key: quoteKey,
            message:
              (typeof data.error === "string" && data.error.trim()) ||
              "Tax could not be calculated right now. Please try again shortly.",
          });
        }
      } catch {
        if (!cancelled) {
          setQuoteError({ key: quoteKey, message: "Network error. Could not calculate tax." });
        }
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [quoteKey]);

  // Eligibility: only once phone + email look valid, debounced. Failure/unavailable → fall back to
  // every method (never blocks checkout; the server still enforces on /api/orders).
  const eligPhone = normalisePhone(form.phone) ? form.phone.trim() : "";
  const eligEmail = normaliseEmail(form.email) ? form.email.trim() : "";
  const eligKey = eligPhone && eligEmail ? JSON.stringify({ phone: eligPhone, email: eligEmail, quoteKey }) : "";
  useEffect(() => {
    if (!eligKey) return;
    const parsed = JSON.parse(eligKey) as { phone: string; email: string; quoteKey: string };
    const cartState = JSON.parse(parsed.quoteKey) as { items: Array<[number, number]>; coupon: string | null };
    if (cartState.items.length === 0) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/checkout/eligibility", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: parsed.phone,
            email: parsed.email,
            items: cartState.items.map(([id, qty]) => ({ id, qty })),
            couponCode: cartState.coupon || undefined,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (cancelled) return;
        const next = res.ok ? parseEligibility(data) : null;
        setElig(next);
        if (next) {
          setPaymentMethod((cur) => (next.allowedMethods.includes(cur) ? cur : next.allowedMethods[0]));
        }
      } catch {
        if (!cancelled) setElig(null);
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [eligKey]);

  // Ignore stale eligibility once phone/email are cleared.
  const eligActive = eligKey ? elig : null;
  const allowedMethods = eligActive ? eligActive.allowedMethods : null;
  const codOtpActive = paymentMethod === "cod" && !!eligActive?.otpRequired;
  const otpToken = otpState && otpState.phone === form.phone ? otpState.token : "";
  const advanceCharge = paymentMethod === "cod" && eligActive ? eligActive.advanceDeliveryCharge : 0;
  const codGateOk = (!codOtpActive || !!otpToken) && (advanceCharge <= 0 || !!advanceReference.trim());

  const quoteReady = quote !== null && quote.key === quoteKey;
  const currentQuoteError = quoteError && quoteError.key === quoteKey ? quoteError.message : "";
  const shipping = quoteReady ? quote.shipping : 0;
  // Only ever non-empty when the server returned a zone estimate (flag on); otherwise no extra line.
  const shippingEstimate = quoteReady ? quote.shipping_estimate : "";
  // restrict-to-zones refusal (BATCH-17): only ever true when the server says deliverable:false.
  const notDeliverable = quoteReady && !quote.deliverable;
  const opsBlocked = notDeliverable || areaMissing || pickupMissing;
  const subtotal = quoteReady ? quote.subtotal : total;
  const discountAmount = quoteReady ? quote.discount : couponApplied ? couponApplied.discount_amount : 0;
  const taxLabelDisplay = quoteReady
    ? quote.prices_include_tax ? `${quote.tax_label} (included)` : quote.tax_label
    : "Tax";
  const taxAmountDisplay = quoteReady ? formatPrice(quote.vat_amount) : "—";
  const grandTotalDisplay = quoteReady ? formatPrice(quote.total) : "—";
  const isPrepaid = paymentMethod !== "cod";
  // F-3 free-delivery progress bar (CMS on/off; needs zone + free_min > 0 + city chosen).
  const freeshipBarOn = cmsText(sc, "cart_freeship_bar_enabled", "1") === "1";
  const freeMinQ = quoteReady ? quote.free_min : null;
  const freeBaseQ = quoteReady ? quote.free_ship_base : null;
  const cityChosen = form.city.trim().length > 0;
  const showFreeshipBar =
    freeshipBarOn &&
    shippingFlagOn &&
    quoteReady &&
    !!quote.shipping_zone &&
    cityChosen &&
    freeMinQ !== null &&
    freeMinQ > 0 &&
    freeBaseQ !== null;
  const freeshipUnlocked = showFreeshipBar && freeBaseQ! >= freeMinQ!;
  const freeshipRemaining = showFreeshipBar && !freeshipUnlocked ? Math.max(0, freeMinQ! - freeBaseQ!) : 0;
  const freeshipProgressPct =
    showFreeshipBar && freeMinQ! > 0
      ? Math.min(100, Math.max(0, Math.round((freeBaseQ! / freeMinQ!) * 100)))
      : 0;

  const applyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponChecking(true); setCouponError(""); setCouponApplied(null);
    const res = await fetch("/api/coupons?action=validate", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ code: couponCode, cart_total: subtotal + shipping }) }).then(r=>r.json()).catch(()=>({}));
    if (res.valid) { setCouponApplied(res); setCouponError(""); }
    else { setCouponError(res.message || "Invalid coupon"); }
    setCouponChecking(false);
  };

  const handleOrder = async () => {
    if (cart.length === 0 || !quoteReady || opsBlocked) return;
    if (!codGateOk) {
      setOrderError(codOtpActive && !otpToken ? CUSTOMER_TEXTS.COD_OTP_REQUIRED : CUSTOMER_TEXTS.ADVANCE_DELIVERY_HINT);
      return;
    }
    // D66 client-side: field messages, no network call when invalid.
    const contactCheck = validateCheckoutContact({
      name: form.name,
      phone: form.phone,
      email: form.email,
      address: streetRequired ? form.address : "—",
      city: isPickupSel ? "—" : form.city,
      province: !shippingFlagOn || isPickupSel ? "Punjab" : form.province,
    });
    if (!contactCheck.ok) {
      const msg =
        contactCheck.code === "invalid_phone"
          ? cmsText(sc, "cart_err_phone", checkoutErrorMessage(contactCheck.code))
          : contactCheck.code === "invalid_email"
            ? cmsText(sc, "cart_err_email", checkoutErrorMessage(contactCheck.code))
            : contactCheck.code === "invalid_province" || (contactCheck.field === "province" && contactCheck.code === "required")
              ? cmsText(sc, "cart_err_province", checkoutErrorMessage(contactCheck.code === "required" ? "invalid_province" : contactCheck.code))
              : cmsText(sc, "cart_err_required", checkoutErrorMessage(contactCheck.code));
      setFieldErrors({ [contactCheck.field]: msg });
      setOrderError("");
      return;
    }
    setFieldErrors({});
    setPlacing(true);
    setOrderError("");

    try {
      const idempotencyKey = getOrCreateCheckoutIdempotencyKey();
      let receiptPath = "";
      let advanceReceiptPath = "";

      if (advanceCharge > 0 && advanceReceiptFile) {
        const up = await uploadAdvanceReceipt(advanceReceiptFile);
        if ("error" in up) {
          setOrderError(up.error);
          setPlacing(false);
          return;
        }
        advanceReceiptPath = up.path;
      }

      if (receiptFile) {
        if (!/^(image\/(jpeg|png|webp|gif)|application\/pdf)$/i.test(receiptFile.type)) {
          setOrderError("Please upload a JPG, PNG, WEBP, GIF or PDF receipt.");
          setPlacing(false);
          return;
        }

        const signature = receiptFileSignature(receiptFile);
        const cachedPath = readCachedReceiptPath();
        const cachedSig = readCachedReceiptSignature();

        if (cachedPath && cachedSig === signature) {
          receiptPath = cachedPath;
        } else {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(receiptFile);
          });
          const uploadRes = await fetch("/api/upload-receipt", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ file: base64, name: receiptFile.name }),
          });
          const uploadData = await uploadRes.json().catch(() => ({}));
          if (!uploadRes.ok || !uploadData.path) {
            setOrderError(
              (typeof uploadData.error === "string" && uploadData.error.trim()) ||
                "Receipt upload failed. Please try a JPG, PNG, WEBP, GIF or PDF under 5MB."
            );
            setPlacing(false);
            return;
          }
          receiptPath = String(uploadData.path);
          cacheReceiptPath(receiptPath, signature);
        }
      } else {
        // Refresh / lost File object: reuse prior path so fingerprint stays stable for retries.
        receiptPath = readCachedReceiptPath();
      }

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotency_key: idempotencyKey,
          customer_name: form.name,
          customer_email: form.email,
          customer_phone: form.phone,
          delivery_address: [form.address, form.area].filter(Boolean).join(", "),
          city: form.city,
          postcode: [form.province, form.postcode].filter(Boolean).join(" — "),
          notes: form.notes,
          payment_method: paymentMethod,
          receipt_path: receiptPath,
          payment_reference: paymentReference || null,
          items: cart.map((item) => ({ id: item.id, qty: item.qty })),
          coupon_code: couponApplied?.code || null,
          ...(shippingFlagOn ? { province: form.province } : {}),
          ...(opsOn
            ? {
                ...(pickupFlagOn ? { fulfilment, pickup_point_id: pickupPointIdEff } : {}),
                ...(areasFlagOn ? { area_id: areaIdEff, other_area: otherAreaEff } : {}),
              }
            : {}),
          ...(codOtpActive && otpToken ? { verification_token: otpToken } : {}),
          ...(advanceCharge > 0
            ? { advance_reference: advanceReference.trim(), advance_receipt_path: advanceReceiptPath }
            : {}),
        })
      });

      const data = await res.json().catch(() => ({} as Record<string, unknown>));
      const orderId =
        res.ok && data && typeof (data as { order_id?: unknown }).order_id === "string"
          ? (data as { order_id: string }).order_id
          : null;

      if (orderId) {
        const payload = data as {
          subtotal?: unknown;
          shipping?: unknown;
          vat_amount?: unknown;
          tax_label?: unknown;
          discount_amount?: unknown;
          total?: unknown;
          coupon_code?: unknown;
          items?: unknown;
        };

        const serverItems = mapAuthoritativeOrderItems(payload.items);
        const serverSubtotal = parseNonNegMoney(payload.subtotal);
        const serverShipping = parseNonNegMoney(payload.shipping);
        const serverVatAmount = parseNonNegMoney(payload.vat_amount);
        const serverDiscountAmount = parseNonNegMoney(payload.discount_amount);
        const serverGrandTotal = parseNonNegMoney(payload.total);

        if (
          !serverItems ||
          serverSubtotal === null ||
          serverShipping === null ||
          serverVatAmount === null ||
          serverDiscountAmount === null ||
          serverGrandTotal === null
        ) {
          // Order is already committed — do not present as placement failure / retry.
          clearCheckoutAttemptState();
          clearCart();
          setOrderError(
            `Your order ${orderId} was placed successfully, but we couldn't load the full confirmation details. Please contact support with this Order ID. Do not place the order again.`
          );
          setPlacing(false);
          return;
        }

        // Label stored with the order by the server (from CMS tax rules at placement time).
        const serverTaxLabel =
          typeof payload.tax_label === "string" && payload.tax_label.trim()
            ? payload.tax_label.trim()
            : "Tax";
        const serverCouponCode =
          typeof payload.coupon_code === "string" && payload.coupon_code.trim()
            ? payload.coupon_code.trim()
            : null;
        const successCouponApplied =
          serverCouponCode && serverDiscountAmount > 0
            ? { code: serverCouponCode }
            : null;

        const host = SITE_URL.replace(/^https?:\/\//, "");
        const itemsList = serverItems
          .map((i) => `• ${i.name} x${i.qty} — ${formatPrice(i.price * i.qty)}`)
          .join("\n");
        const fullAddress = isPickupSel
          ? `Pickup: ${selectedPoint ? `${selectedPoint.name}, ${selectedPoint.address}` : ""}`
          : [form.address, form.area, form.city, form.province, form.postcode].filter(Boolean).join(', ');
        const waMessage = [
          `🛍️ *NEW ORDER — ${host}*`,
          '',
          `📋 *Order ID:* ${orderId}`,
          `👤 *Name:* ${form.name}`,
          `📧 *Email:* ${form.email}`,
          `📱 *Phone:* ${form.phone}`,
          `📍 *Address:* ${fullAddress}`,
          form.notes ? `📝 *Notes:* ${form.notes}` : null,
          '',
          '🛒 *Items:*',
          itemsList,
          '',
          `💰 *Subtotal:* ${formatPrice(serverSubtotal)}`,
          `🚚 *Shipping:* ${serverShipping === 0 ? 'Free' : formatPrice(serverShipping)}`,
          `🧾 *${serverTaxLabel}:* ${formatPrice(serverVatAmount)}`,
          successCouponApplied ? `🎟️ *Discount (${successCouponApplied.code}):* -${formatPrice(serverDiscountAmount)}` : null,
          `💵 *Total: ${formatPrice(serverGrandTotal)}*`,
          '',
          `💳 *Payment:* ${paymentLabel(paymentMethod)}`,
          isPrepaid && (receiptFile || receiptPath) ? '✅ Payment receipt uploaded' : '',
          paymentReference ? `🏷️ *Payment Reference:* ${paymentReference}` : isPrepaid ? '💳 *Payment Reference:* Not provided' : null,
          '',
          '📦 *Status:* Pending ⏳',
          `— Sent from ${host}`,
        ].filter(Boolean).join('\n');

        sessionStorage.setItem('orderSuccess', JSON.stringify({
          orderId,
          items: serverItems,
          subtotal: serverSubtotal,
          shipping: serverShipping,
          vatAmount: serverVatAmount,
          taxLabel: serverTaxLabel,
          discountAmount: serverDiscountAmount,
          grandTotal: serverGrandTotal,
          couponApplied: successCouponApplied,
          form,
          paymentMethod,
          waMessage,
        }));
        clearCheckoutAttemptState();
        clearCart();
        window.location.href = '/cart/success';
      } else {
        const serverError =
          data && typeof (data as { error?: unknown }).error === "string"
            ? (data as { error: string }).error.trim()
            : "";
        if (res.status === 409) {
          setOrderError(
            serverError ||
              "This checkout attempt differs from an earlier submission. Do not resubmit blindly — start a fresh checkout or contact support."
          );
        } else {
          setOrderError(
            serverError ||
              "Order could not be placed. Please try again or contact us on WhatsApp."
          );
        }
      }
    } catch {
      setOrderError("Network error. Please check your connection and try again.");
    }
    setPlacing(false);
  };

  return (
    <>
      <style>{navStyles}</style>
      
      <Navbar cta="none" />

      <div className="page-wrapper">
        <div className="page-header">
          <div className="section-tag">✦ {step === "cart" ? cmsText(sc, "cart_tag", "Your Cart") : cmsText(sc, "checkout_tag", "Checkout")}</div>
          <h1 className="page-title">{step === "cart" ? cmsText(sc, "cart_title", "My Cart") : cmsText(sc, "checkout_title", "Complete Order")}</h1>
        </div>

        {step === "cart" && (
          <div className="cart-layout">
            {cartTypes.anyDigital ? (
              <p data-cart-digital-note="1" style={{ fontSize: 13, color: "var(--muted-warm)", marginBottom: 14, lineHeight: 1.5 }}>
                {cmsText(sc, "cart_digital_note", CMS_PRODUCT_TYPE_DEFAULTS.cart_digital_note)}
              </p>
            ) : null}
            <div className="cart-items">
              {cart.length === 0 ? (
                <div className="cart-empty">
                  <span className="cart-empty-icon">🛒</span>
                  <h3>{cmsText(sc, "cart_empty_title", "Your cart is empty")}</h3>
                  <p>{cmsText(sc, "cart_empty_sub", "Add some products to get started!")}</p>
                  <a href={cmsText(sc, "cart_empty_link", "/")} className="btn-primary">{cmsText(sc, "cart_empty_btn", "Browse Products")}</a>
                </div>
              ) : (
                cart.map(item => (
                  <div className="cart-item" key={item.id}>
                    <div className="cart-item-image">📦</div>
                    <div className="cart-item-details">
                      <div className="cart-item-name">{item.name}</div>
                      <div className="cart-item-price">{formatPrice(item.price * item.qty)}</div>
                    </div>
                    <div className="cart-item-actions">
                      <div className="qty-control">
                        <button className="qty-btn" onClick={() => updateQty(item.id, -1)}>−</button>
                        <span className="qty-num">{item.qty}</span>
                        <button className="qty-btn" onClick={() => updateQty(item.id, 1)}>+</button>
                      </div>
                      <button className="remove-btn" onClick={() => removeFromCart(item.id)}>✕ Remove</button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="order-summary">
              <div className="summary-header"><h3>{cmsText(sc, "cart_summary", "Order Summary")}</h3></div>
              <div className="summary-body">
                <div className="summary-row"><span>{cmsText(sc, "cart_subtotal", "Subtotal")}</span><span>{formatPrice(subtotal)}</span></div>
                <div className="summary-row"><span>{cmsText(sc, "cart_shipping", "Shipping")}</span><span>{shipping === 0 ? cmsText(sc, "cart_shipping_free", "Free") : formatPrice(shipping)}</span></div>
                {shippingEstimate && <div className="summary-row" data-shipping-estimate="1" style={{fontSize:12,opacity:0.7,marginTop:-4}}><span>{shippingEstimate}</span></div>}
                {showFreeshipBar && (
                  <div data-freeship-bar="1" style={{margin:"10px 0 4px"}}>
                    <div style={{fontSize:12,color:freeshipUnlocked?"var(--success)":"var(--text-3)",marginBottom:6}}>
                      {freeshipUnlocked
                        ? cmsText(sc, "cart_freeship_unlocked", "You have unlocked FREE delivery!")
                        : cmsText(sc, "cart_freeship_progress", "Add {amount} more for FREE delivery").replace("{amount}", formatPrice(freeshipRemaining))}
                    </div>
                    <div style={{height:4,background:"rgba(var(--brand-rgb), 0.15)",borderRadius:2,overflow:"hidden"}}>
                      <div style={{height:"100%",width:`${freeshipProgressPct}%`,background:"var(--brand)",transition:"width 0.25s ease"}} />
                    </div>
                  </div>
                )}
                <div className="summary-row"><span>{taxLabelDisplay}</span><span>{taxAmountDisplay}</span></div>
                {couponApplied && <div className="summary-row" style={{color:"var(--c-00c864)"}}><span>Discount ({couponApplied.code})</span><span>-{formatPrice(discountAmount)}</span></div>}
                <hr className="summary-divider" />
                <div className="summary-row summary-total"><span>{cmsText(sc, "cart_total", "Total")}</span><span>{grandTotalDisplay}</span></div>
                {currentQuoteError && <div style={{fontSize:12,color:"var(--danger)",marginTop:8}} role="alert">⚠️ {currentQuoteError}</div>}
              </div>
              {/* Coupon input */}
              <div style={{padding:"0 20px 16px"}}>
                <div style={{display:"flex",gap:8,marginBottom:6}}>
                  <input className="cart-coupon-input" style={{flex:1,background:"rgba(var(--accent-glow-rgb), 0.08)",border:"1px solid rgba(var(--accent-glow-rgb), 0.25)",borderRadius:8,padding:"8px 12px",color:"white",fontSize:13,outline:"none"}} placeholder="Coupon code" value={couponCode} onChange={e=>setCouponCode(e.target.value.toUpperCase())} onKeyDown={e=>e.key==="Enter"&&applyCoupon()} />
                  <button className="cart-coupon-apply" style={{background:"rgba(var(--accent-glow-rgb), 0.2)",border:"1px solid rgba(var(--accent-glow-rgb), 0.4)",color:"var(--brand-ink)",padding:"8px 16px",borderRadius:8,cursor:"pointer",fontSize:13,fontWeight:600,whiteSpace:"nowrap"}} onClick={applyCoupon} disabled={couponChecking}>{couponChecking?"...":"Apply"}</button>
                </div>
                {couponApplied && <div style={{fontSize:12,color:"var(--c-00c864)"}}>✅ {couponApplied.message} — Save {formatPrice(discountAmount)}</div>}
                {couponError && <div style={{fontSize:12,color:"var(--c-ff6666)"}}>❌ {couponError}</div>}
              </div>
              <button className="checkout-btn" disabled={cart.length === 0 || !quoteReady} onClick={() => setStep("checkout")}>
                {cmsText(sc, "cart_checkout_btn", "Proceed to Checkout →")}
              </button>
            </div>
          </div>
        )}

        {step === "checkout" && (
          <div className="checkout-section">
            <div className="checkout-grid">
              <div>
                <div className="form-section">
                  <h3>{cmsText(sc, "cart_details_heading", "Your Details")}</h3>
                  {pickupFlagOn && pickupPoints.length > 0 && (
                    <div className="form-group" data-fulfilment-choice="1" role="radiogroup" aria-label="How would you like to receive your order?">
                      <label>How would you like to receive your order?</label>
                      <div style={{display:"flex",gap:16,flexWrap:"wrap"}}>
                        <label style={{display:"flex",alignItems:"center",gap:6,cursor:"pointer"}}>
                          <input type="radio" name="fulfilment" data-fulfilment="delivery" checked={fulfilment === "delivery"} onChange={() => setFulfilment("delivery")} />
                          Delivery
                        </label>
                        <label style={{display:"flex",alignItems:"center",gap:6,cursor:"pointer"}}>
                          <input type="radio" name="fulfilment" data-fulfilment="pickup" checked={fulfilment === "pickup"} onChange={() => setFulfilment("pickup")} />
                          Pickup from store
                        </label>
                      </div>
                    </div>
                  )}
                  {[

                    {label:"Full Name", key:"name", type:"text", placeholder:"Ahmed Khan"},
                    {label:"Email Address", key:"email", type:"email", placeholder:"ahmed@email.com"},
                    {label:"WhatsApp / Phone", key:"phone", type:"tel", placeholder:"03XX XXXXXXX"},
                    {label:"House / Street Address", key:"address", type:"text", placeholder:"House 12, Street 5"},
                    {label:"Area / Locality", key:"area", type:"text", placeholder:"DHA Phase 5"},
                  ].filter(f => !( (!streetRequired || isPickupSel) && (f.key === "address" || f.key === "area"))).map(f => (

                    <div className="form-group" key={f.key}>
                      <label>{f.label}</label>
                      <input type={f.type} placeholder={f.placeholder}
                        value={form[f.key as keyof typeof form]}
                        onChange={e => {
                          setForm({...form, [f.key]: e.target.value});
                          const fk = f.key as CheckoutContactField;
                          if (fieldErrors[fk]) setFieldErrors((prev) => ({ ...prev, [fk]: undefined }));
                        }} />
                      {fieldErrors[f.key as CheckoutContactField] && (
                        <div style={{color:"var(--danger)",fontSize:12,marginTop:6}} role="alert">{fieldErrors[f.key as CheckoutContactField]}</div>
                      )}
                    </div>
                  ))}
                  {isPickupSel ? (
                    <div className="form-group" data-pickup-select="1">
                      <label htmlFor="cart-pickup-point">Pickup point</label>
                      <select
                        id="cart-pickup-point"
                        value={pickupPointIdEff ?? ""}
                        onChange={e => setPickupPointId(e.target.value ? Number(e.target.value) : null)}
                      >
                        <option value="">Select a pickup point</option>
                        {pickupPoints.map((p) => (
                          <option key={p.id} value={p.id}>{p.name} — {p.city}</option>
                        ))}
                      </select>
                      {selectedPoint && (
                        <div data-pickup-details="1" style={{fontSize:12,opacity:0.8,marginTop:6,lineHeight:1.5}}>
                          {selectedPoint.address}
                          {selectedPoint.hours_text ? ` · ${selectedPoint.hours_text}` : ""}
                          {selectedPoint.map_url && /^https:\/\//i.test(selectedPoint.map_url) ? (
                            <> · <a href={selectedPoint.map_url} target="_blank" rel="noopener noreferrer">Map</a></>
                          ) : null}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                  <div className="form-group">
                    <label>Province</label>
                    <select value={form.province} onChange={e => {
                      setForm({...form, province: e.target.value});
                      if (fieldErrors.province) setFieldErrors((prev) => ({ ...prev, province: undefined }));
                    }}>
                      <option value="">Select province</option>
                      {PAKISTAN_PROVINCES.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                    {fieldErrors.province && (
                      <div style={{color:"var(--danger)",fontSize:12,marginTop:6}} role="alert">{fieldErrors.province}</div>
                    )}
                  </div>
                  <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:"14px"}}>
                    <div className="form-group">
                      <label>City</label>
                      <input
                        type="text"
                        placeholder="Lahore"
                        value={form.city}
                        {...(areasFlagOn ? { list: "cart-city-options", autoComplete: "off", "data-city-input": "1" } : {})}
                        onChange={e => {
                          setForm({...form, city: e.target.value});
                          if (areasFlagOn) { setAreaId(null); setOtherArea(false); }
                          if (fieldErrors.city) setFieldErrors((prev) => ({ ...prev, city: undefined }));
                        }}
                      />
                      {fieldErrors.city && (
                        <div style={{color:"var(--danger)",fontSize:12,marginTop:6}} role="alert">{fieldErrors.city}</div>
                      )}
                      {areasFlagOn && (
                        <datalist id="cart-city-options">
                          {cityOptions.map((name) => (<option key={name} value={name} />))}
                        </datalist>
                      )}
                    </div>
                    <div className="form-group">
                      <label>Postal Code (optional)</label>
                      <input type="text" placeholder="54000" value={form.postcode} onChange={e => setForm({...form, postcode: e.target.value})} />
                    </div>
                  </div>
                  {showAreaSelect && (
                    <div className="form-group" data-area-select="1">
                      <label htmlFor="cart-delivery-area">Delivery area</label>
                      <select
                        id="cart-delivery-area"
                        required
                        value={otherAreaEff ? "other" : areaIdEff ?? ""}
                        onChange={e => {
                          const v = e.target.value;
                          if (v === "other") { setOtherArea(true); setAreaId(null); }
                          else { setOtherArea(false); setAreaId(v ? Number(v) : null); }
                        }}
                      >
                        <option value="">Select your area</option>
                        {flattenAreaTree(cityAreas).map(({ area, depth }) => (
                          <option key={area.id} value={area.id}>{`${"\u00A0\u00A0".repeat(depth)}${depth > 0 ? "– " : ""}${area.name}`}</option>
                        ))}
                        <option value="other">Other area</option>
                      </select>
                    </div>
                  )}
                    </>
                  )}
                  {notDeliverable && (
                    <div data-not-deliverable="1" role="alert" style={{fontSize:13,color:"var(--c-b45309)",marginBottom:14}}>
                      {quote?.deliverable_reason || "We don't deliver to this area yet."}
                    </div>
                  )}
                  <div className="form-group">
                    <label>Order Notes (Optional)</label>
                    <textarea placeholder="Any special instructions..." value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} />
                  </div>
                </div>
              </div>

              <div>
                <div className="form-section">
                  <h3>{cmsText(sc, "cart_pay_heading", "Payment Method")}</h3>
                  <PaymentMethodPicker
                    allowedMethods={allowedMethods}
                    value={paymentMethod}
                    onChange={setPaymentMethod}
                    options={[
                      { val: "cod" as PaymentMethod, label: cmsText(sc, "cart_pay_cod_label", "Cash on Delivery (COD)"), sub: cmsText(sc, "cart_pay_cod_sub", "Pay in cash when your order arrives") },
                      { val: "jazzcash" as PaymentMethod, label: cmsText(sc, "cart_pay_jazz_label", "JazzCash"), sub: cmsText(sc, "cart_pay_jazz_sub", "Pay via JazzCash and enter your payment reference") },
                      { val: "easypaisa" as PaymentMethod, label: cmsText(sc, "cart_pay_easy_label", "Easypaisa"), sub: cmsText(sc, "cart_pay_easy_sub", "Pay via Easypaisa and enter your payment reference") },
                      { val: "bank" as PaymentMethod, label: cmsText(sc, "cart_pay_bank_label", "Bank Transfer"), sub: cmsText(sc, "cart_pay_bank_sub", "Transfer to our bank and upload your receipt") },
                    ]}
                  />
                  {allowedMethods && !allowedMethods.includes("cod") && (
                    <div style={{fontSize:12,color:"var(--c-b45309)",marginBottom:14}} role="status">{CUSTOMER_TEXTS.COD_NOT_AVAILABLE}</div>
                  )}

                  {paymentMethod === "cod" && (
                    <div className="bank-details">
                      <h4>Cash on Delivery</h4>
                      <div className="bank-row"><span>Amount Due</span><span>{grandTotalDisplay}</span></div>
                    </div>
                  )}

                  {codOtpActive && (
                    <CodOtpStep
                      key={form.phone}
                      phone={form.phone}
                      disabled={placing}
                      onVerified={(token) => setOtpState({ phone: form.phone, token })}
                    />
                  )}

                  {advanceCharge > 0 && (
                    <AdvanceDeliveryFields
                      charge={advanceCharge}
                      reference={advanceReference}
                      onReferenceChange={setAdvanceReference}
                      receiptFile={advanceReceiptFile}
                      onReceiptFileChange={setAdvanceReceiptFile}
                    />
                  )}

                  {isPrepaid && (
                    <>
                      <div className="bank-details">
                        <h4>{paymentLabel(paymentMethod)} details</h4>
                        <p style={{fontSize:13,color:"var(--text-4)",lineHeight:1.6,marginBottom:10}}>
                          {cmsText(sc, "cart_prepaid_help", "Account details will be shared after your order. Enter your payment reference below if you have already paid, or wait for our WhatsApp message with the account number.")}
                        </p>
                        <div className="bank-row"><span>Amount</span><span>{grandTotalDisplay}</span></div>
                      </div>
                      <div className="form-group">
                        <label>Upload Payment Receipt (Optional)</label>
                        <div className={`upload-area ${receiptFile ? "has-file" : ""}`}>
                          <span className="upload-icon">{receiptFile ? "✅" : "📎"}</span>
                          <div className="upload-text">
                            {receiptFile ? <strong>{receiptFile.name}</strong> : <><strong>Click to upload</strong> your receipt</>}
                          </div>
                          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.pdf" onChange={e => setReceiptFile(e.target.files?.[0] || null)} />
                        </div>
                      </div>
                      <div className="form-group">
                        <label>Payment Reference</label>
                        <input
                          type="text"
                          placeholder="JazzCash / Easypaisa / bank reference (optional)"
                          value={paymentReference}
                          onChange={e => setPaymentReference(e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  <div className="summary-body" style={{background:"rgba(var(--accent-glow-rgb), 0.05)", borderRadius:"12px", marginBottom:"16px"}}>
                    <div className="summary-row"><span>{cmsText(sc, "cart_subtotal", "Subtotal")}</span><span>{formatPrice(subtotal)}</span></div>
                    <div className="summary-row"><span>{cmsText(sc, "cart_shipping", "Shipping")}</span><span>{shipping === 0 ? cmsText(sc, "cart_shipping_free", "Free") : formatPrice(shipping)}</span></div>
                {shippingEstimate && <div className="summary-row" data-shipping-estimate="1" style={{fontSize:12,opacity:0.7,marginTop:-4}}><span>{shippingEstimate}</span></div>}
                    {showFreeshipBar && (
                      <div data-freeship-bar="1" style={{margin:"10px 0 4px"}}>
                        <div style={{fontSize:12,color:freeshipUnlocked?"var(--success)":"var(--text-3)",marginBottom:6}}>
                          {freeshipUnlocked
                            ? cmsText(sc, "cart_freeship_unlocked", "You have unlocked FREE delivery!")
                            : cmsText(sc, "cart_freeship_progress", "Add {amount} more for FREE delivery").replace("{amount}", formatPrice(freeshipRemaining))}
                        </div>
                        <div style={{height:4,background:"rgba(var(--brand-rgb), 0.15)",borderRadius:2,overflow:"hidden"}}>
                          <div style={{height:"100%",width:`${freeshipProgressPct}%`,background:"var(--brand)",transition:"width 0.25s ease"}} />
                        </div>
                      </div>
                    )}
                    <div className="summary-row"><span>{taxLabelDisplay}</span><span>{taxAmountDisplay}</span></div>
                    {couponApplied && <div className="summary-row" style={{color:"var(--c-00c864)"}}><span>Discount ({couponApplied.code})</span><span>-{formatPrice(discountAmount)}</span></div>}
                    <hr className="summary-divider" />
                    <div className="summary-row summary-total"><span>{cmsText(sc, "cart_total", "Total")}</span><span>{grandTotalDisplay}</span></div>
                {currentQuoteError && <div style={{fontSize:12,color:"var(--danger)",marginTop:8}} role="alert">⚠️ {currentQuoteError}</div>}
                  </div>
                  <div style={{background:"rgba(var(--brand-rgb), 0.08)",border:"1px solid rgba(var(--brand-rgb), 0.2)",borderRadius:"12px",padding:"12px 14px",fontSize:"13px",lineHeight:1.6,color:"var(--text-3)",marginBottom:"16px"}}>
                    {cmsText(sc, "cart_delivery_note", "We deliver across Pakistan. You will receive order updates on WhatsApp.")}
                  </div>

                  <button className="place-order-btn"
                    disabled={placing || cart.length === 0 || !quoteReady || !codGateOk || opsBlocked}
                    onClick={handleOrder}>
                    {placing ? cmsText(sc, "cart_placing", "Placing Order...") : cmsText(sc, "cart_place_btn", "Place Order →")}
                  </button>
                  <p style={{fontSize:12,color:"var(--muted)",marginTop:10,lineHeight:1.5,textAlign:"center"}}>
                    {cmsText(sc, "cart_policy_prefix", "By placing your order, you agree to our")}{" "}
                    <a href="/terms" target="_blank" rel="noopener noreferrer" style={{color:"var(--brand-ink)"}}>{cmsText(sc, "terms_title", "Terms & Conditions")}</a>
                    {" "}and{" "}
                    <a href="/refund-policy" target="_blank" rel="noopener noreferrer" style={{color:"var(--brand-ink)"}}>{cmsText(sc, "refund_title", "Refund Policy")}</a>.
                  </p>
                  {orderError && (
                    <div style={{marginTop:"14px",background:"rgba(var(--rgb-extra-7), 0.1)",border:"1px solid rgba(var(--rgb-extra-7), 0.3)",borderRadius:"12px",padding:"14px 16px"}}>
                      <p style={{color:"var(--c-ff8888)",fontSize:"13px",marginBottom:"10px"}}>⚠️ {orderError}</p>
                      <div style={{display:"flex",gap:"10px",flexWrap:"wrap"}}>
                        <button onClick={handleOrder} style={{background:"rgba(var(--rgb-extra-7), 0.2)",border:"1px solid rgba(var(--rgb-extra-7), 0.4)",color:"var(--c-ff8888)",padding:"7px 16px",borderRadius:"8px",fontSize:"12px",cursor:"pointer"}}>
                          🔄 Retry
                        </button>
                        <a href={contact.whatsappUrl} target="_blank" rel="noopener noreferrer" style={{background:"rgba(var(--wa-rgb), 0.15)",border:"1px solid rgba(var(--wa-rgb), 0.3)",color:"var(--wa)",padding:"7px 16px",borderRadius:"8px",fontSize:"12px",textDecoration:"none"}}>
                          💬 WhatsApp Us
                        </a>
                      </div>
                    </div>
                  )}
                  <button onClick={() => setStep("cart")} style={{width:"100%", background:"none", border:"none", color:"rgba(var(--white-rgb), 0.4)", fontSize:"13px", marginTop:"12px", cursor:"pointer"}}>
                    ← Back to Cart
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <SiteFooter />
      </div>
    </>
  );
}