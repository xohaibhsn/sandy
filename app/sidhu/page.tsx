"use client";
import { useState, useEffect, useRef, useCallback, Fragment } from "react";
import dynamic from "next/dynamic";
import { toEditorHtml } from "@/lib/contentHtml";
import { LEGAL_DEFAULT_HTML } from "@/lib/legalContent";
import { CLOUDINARY_FOLDER, SITE_NAME_CAPS, SITE_URL, formatPrice, parsePrice } from "@/lib/site";
import { adminFetchList, adminRequest } from "@/lib/adminRequest";
import { buildProductCategoryOptions } from "@/lib/adminCategoryOptions";
import AdminBanner from "../../components/admin/AdminBanner";
import AdminSidebarNav from "../../components/admin/AdminSidebarNav";
import CancelOrderDialog from "../../components/admin/CancelOrderDialog";
import OrdersToolbar, {
  EMPTY_ORDER_FILTERS,
  paymentLabel,
  validateOrderFilters,
  type OrderFilterDraft,
} from "../../components/admin/OrdersToolbar";
import Pagination from "../../components/admin/Pagination";
import OrderDetailDrawer, { type DispatchShipping } from "../../components/admin/OrderDetailDrawer";
import ReceiptPreviewModal from "../../components/admin/ReceiptPreviewModal";
import {
  CANCEL_COLUMN_MISSING,
  CANCEL_COLUMN_MISSING_MESSAGE,
  type CancelPresetCode,
} from "../../lib/orderCancel";
import RedirectManager from "../../components/admin/RedirectManager";
import TaxSettingsPanel from "../../components/admin/TaxSettingsPanel";
import ActivityLogPanel from "../../components/admin/ActivityLogPanel";
import AccountSecurityPanel from "../../components/admin/AccountSecurityPanel";
import OrderProtectionSettingsPanel from "../../components/admin/OrderProtectionSettingsPanel";
import CustomerEmailSettingsPanel from "../../components/admin/CustomerEmailSettingsPanel";
import OrderToolsSettingsPanel from "../../components/admin/OrderToolsSettingsPanel";
import ThemeSettingsPanel from "../../components/admin/ThemeSettingsPanel";
import ProductTypeField from "../../components/admin/ProductTypeField";
import SeoPanel from "../../components/admin/SeoPanel";
import ProductListTable from "../../components/admin/ProductListTable";
import BlogListTable from "../../components/admin/BlogListTable";
import StickySaveBar from "../../components/admin/StickySaveBar";
import ConfirmDialog from "../../components/admin/ConfirmDialog";
import MediaLibrary from "../../components/admin/MediaLibrary";
import MediaPickerModal from "../../components/admin/MediaPickerModal";
import MenuEditor from "../../components/admin/MenuEditor";
import SeoPagesEditor from "../../components/admin/SeoPagesEditor";
import CategorySeoSection, { CategorySeoDot } from "../../components/admin/CategorySeoSection";
import { isFormDirty, snapshotForm } from "@/lib/formDirty";
import { clearBlogDraft, formatDraftTime, readBlogDraft, writeBlogDraft } from "@/lib/blogLocalDraft";
import ShippingSettingsPanel from "../../components/admin/ShippingSettingsPanel";
import BlacklistPanel, { CustomerBlockButton } from "../../components/admin/BlacklistPanel";
import DashboardCards from "../../components/admin/DashboardCards";
import CodInsightsPanel from "../../components/admin/CodInsightsPanel";
import AdminGlobalSearch, { type AdminSearchTarget } from "../../components/admin/AdminGlobalSearch";
const TipTapEditor = dynamic(() => import("../../components/admin/TipTapEditor"), { ssr: false });

const styles = `
*, *::before, *::after { margin:0; padding:0; box-sizing:border-box; }
  :root { --purple:#5B21B6; --purple-dark:#4C1D95; --black:#1A1A1A; --text:#111111; --border:#E5E5E5; --gray:#F5F5F5; --gray-text:#666666; --green:#16A34A; --red:#DC2626; --orange:#EA580C; --blue:#2563EB; }
  body { background:#F5F5F5; color:#111111; font-family:var(--font-body); overflow-x:hidden; }

  /* LOGIN */
  .login-screen { min-height:100vh; display:flex; align-items:center; justify-content:center; background:#F5F5F5; }
  .login-box { background:#FFFFFF; border:1px solid #E5E5E5; border-radius:16px; padding:48px 40px; width:100%; max-width:420px; text-align:center; box-shadow:0 4px 24px rgba(0,0,0,0.08); }
  .login-logo { font-family:var(--font-display); font-size:22px; font-weight:800; color:#111111; margin-bottom:6px; }
  .login-sub { font-size:12px; color:#666666; margin-bottom:32px; letter-spacing:2px; text-transform:uppercase; }
  .login-input { width:100%; background:#FFFFFF; border:1px solid #E5E5E5; border-radius:8px; padding:12px 16px; color:#111111; font-family:var(--font-body); font-size:14px; outline:none; margin-bottom:12px; transition:border-color 0.2s; }
  .login-input:focus { border-color:#5B21B6; box-shadow:0 0 0 3px rgba(91,33,182,0.1); }
  .login-input::placeholder { color:#999999; }
  .login-btn { width:100%; background:#5B21B6; color:#FFFFFF; border:none; padding:14px; border-radius:8px; font-size:15px; font-weight:600; cursor:pointer; transition:all 0.2s; margin-top:4px; }
  .login-btn:hover { background:#4C1D95; transform:translateY(-1px); box-shadow:0 4px 12px rgba(91,33,182,0.3); }
  .login-error { color:#DC2626; font-size:13px; margin-top:10px; }

  /* LAYOUT */
  .admin-layout { display:flex; min-height:100vh; }

  /* SIDEBAR */
  .sidebar { width:240px; flex-shrink:0; background:#111111; border-right:none; display:flex; flex-direction:column; position:fixed; top:0; left:0; bottom:0; z-index:50; color:#FFFFFF; }
  .sidebar * { color:#FFFFFF; }
  .sidebar-logo { padding:24px 20px 18px; border-bottom:1px solid rgba(255,255,255,0.1); }
  .sidebar-logo-text { font-family:var(--font-display); font-size:15px; font-weight:800; color:#FFFFFF !important; letter-spacing:1px; }
  .sidebar-label { font-size:10px; color:#AAAAAA !important; letter-spacing:3px; text-transform:uppercase; margin-top:3px; }
  .sidebar-nav { flex:1; padding:16px 10px; display:flex; flex-direction:column; gap:3px; }
  .nav-item { display:flex; align-items:center; gap:10px; padding:11px 12px; border-radius:8px; cursor:pointer; transition:all 0.15s; color:#CCCCCC !important; font-size:13px; font-weight:500; border:none; background:none; width:100%; text-align:left; }
  .nav-item:hover { background:rgba(255,255,255,0.08); color:#FFFFFF !important; }
  .nav-item.active { background:#5B21B6; color:#FFFFFF !important; }
  .nav-icon { font-size:16px; width:20px; text-align:center; color:#FFFFFF !important; }
  .nav-badge { margin-left:auto; background:#EA580C; color:#FFFFFF !important; font-size:10px; font-weight:700; padding:2px 7px; border-radius:20px; }
  .nav-badge.orange { background:#EA580C; color:#FFFFFF !important; }
  .sidebar-footer { padding:14px 10px; border-top:1px solid rgba(255,255,255,0.1); }
  .logout-btn { display:flex; align-items:center; gap:10px; padding:10px 12px; border-radius:8px; cursor:pointer; color:#FF9999 !important; font-size:13px; border:none; background:none; width:100%; transition:all 0.15s; }
  .logout-btn:hover { background:rgba(220,38,38,0.15); color:#FF6666 !important; }

  /* MAIN */
  .main-content { margin-left:240px; flex:1; padding:28px; min-height:100vh; background:#F5F5F5; }
  .top-bar { display:flex; justify-content:space-between; align-items:center; margin-bottom:24px; }
  .page-heading { font-family:var(--font-display); font-size:22px; font-weight:700; color:#111111; }
  .page-heading span { color:#5B21B6; }
  .top-right { display:flex; align-items:center; gap:14px; position:relative; }
  .admin-badge { background:#F5F5F5; border:1px solid #E5E5E5; color:#666666; font-size:12px; padding:6px 14px; border-radius:20px; }
  .admin-user-btn { display:flex; align-items:center; gap:6px; background:#F5F5F5; border:1px solid #E5E5E5; color:#111111; font-size:13px; font-weight:500; padding:7px 14px; border-radius:20px; cursor:pointer; transition:all 0.15s; }
  .admin-user-btn:hover { background:#EEEEEE; border-color:#CCCCCC; }
  .admin-dropdown { position:absolute; top:calc(100% + 8px); right:0; background:#FFFFFF; border:1px solid #E5E5E5; border-radius:10px; min-width:160px; box-shadow:0 4px 20px rgba(0,0,0,0.12); z-index:200; overflow:hidden; }
  .admin-dropdown-header { padding:12px 16px 10px; border-bottom:1px solid #F0F0F0; }
  .admin-dropdown-name { font-size:14px; font-weight:600; color:#111111; }
  .admin-dropdown-role { font-size:11px; color:#888888; margin-top:1px; }
  .admin-dropdown-item { display:flex; align-items:center; gap:10px; padding:11px 16px; font-size:13px; cursor:pointer; color:#111111; transition:background 0.15s; border:none; background:none; width:100%; text-align:left; }
  .admin-dropdown-item:hover { background:#F5F5F5; }
  .admin-dropdown-item.danger { color:#DC2626; }
  .admin-dropdown-item.danger:hover { background:#FEF2F2; }

  /* STATS */
  .stats-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:14px; margin-bottom:24px; }
  .stat-card { background:#FFFFFF; border:1px solid #E5E5E5; border-radius:12px; padding:20px 18px; box-shadow:0 1px 4px rgba(0,0,0,0.04); }
  .stat-card-top { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:10px; }
  .stat-icon { font-size:26px; }
  .stat-trend { font-size:11px; color:#16A34A; background:rgba(22,163,74,0.1); padding:3px 8px; border-radius:8px; }
  .stat-value { font-family:var(--font-display); font-size:26px; font-weight:700; color:#111111; margin-bottom:3px; }
  .stat-label { font-size:11px; color:#666666; letter-spacing:1px; text-transform:uppercase; }

  /* TABLE */
  .section-card { background:#FFFFFF; border:1px solid #E5E5E5; border-radius:12px; overflow:hidden; margin-bottom:20px; box-shadow:0 1px 4px rgba(0,0,0,0.04); }
  .section-header { padding:18px 20px; border-bottom:1px solid #E5E5E5; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; }
  .section-title { font-family:var(--font-display); font-size:15px; font-weight:700; color:#111111; }
  .section-actions { display:flex; gap:8px; flex-wrap:wrap; }
  .filter-select { background:#F5F5F5; border:1px solid #E5E5E5; color:#111111; padding:7px 12px; border-radius:8px; font-size:13px; outline:none; cursor:pointer; }
  .filter-select option { background:#FFFFFF; color:#111111; }
  .add-btn { background:#5B21B6; color:#FFFFFF; border:none; padding:8px 18px; border-radius:8px; font-size:13px; font-weight:600; cursor:pointer; transition:all 0.15s; }
  .add-btn:hover { background:#4C1D95; }

  .table-wrap { overflow-x:auto; }
  table { width:100%; border-collapse:collapse; }
  th { padding:11px 16px; text-align:left; font-size:11px; letter-spacing:1.5px; text-transform:uppercase; color:#666666; border-bottom:1px solid #E5E5E5; white-space:nowrap; background:#F9F9F9; font-weight:600; }
  td { padding:13px 16px; font-size:13px; color:#333333; border-bottom:1px solid #F0F0F0; vertical-align:middle; }
  tr:last-child td { border-bottom:none; }
  tr:hover td { background:#FAFAFA; }

  .status-badge { display:inline-block; padding:3px 10px; border-radius:20px; font-size:11px; font-weight:700; letter-spacing:0.5px; text-transform:uppercase; }
  .status-pending { background:rgba(234,88,12,0.1); border:1px solid rgba(234,88,12,0.25); color:#EA580C; }
  .status-confirmed { background:rgba(91,33,182,0.1); border:1px solid rgba(91,33,182,0.3); color:#5B21B6; }
  .status-dispatched { background:rgba(37,99,235,0.1); border:1px solid rgba(37,99,235,0.25); color:#2563EB; }
  .status-ready_for_pickup { background:rgba(8,145,178,0.1); border:1px solid rgba(8,145,178,0.28); color:#0E7490; }
  .status-delivered { background:rgba(22,163,74,0.1); border:1px solid rgba(22,163,74,0.3); color:#16A34A; }
  .status-cancelled { background:rgba(220,38,38,0.1); border:1px solid rgba(220,38,38,0.25); color:#DC2626; }

  .action-btn { padding:5px 11px; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer; border:none; transition:all 0.15s; margin-right:4px; }
  .btn-view { background:#F5F5F5; color:#5B21B6; border:1px solid #E5E5E5; }
  .btn-view:hover { background:#5B21B6; color:#FFFFFF; border-color:#5B21B6; }
  .btn-verify { background:rgba(22,163,74,0.08); color:#16A34A; border:1px solid rgba(22,163,74,0.25); }
  .btn-verify:hover { background:#16A34A; color:#FFFFFF; }
  .btn-delete { background:rgba(220,38,38,0.08); color:#DC2626; border:1px solid rgba(220,38,38,0.2); }
  .btn-delete:hover { background:#DC2626; color:#FFFFFF; }
  .btn-edit { background:rgba(91,33,182,0.08); color:#5B21B6; border:1px solid rgba(91,33,182,0.2); }
  .btn-edit:hover { background:#5B21B6; color:#FFFFFF; }

  .modal-product { max-width:760px; width:96vw; max-height:92vh; }
  .seo-box { background:#F9F9F9; border:1px solid #E5E5E5; border-radius:10px; padding:16px; margin-top:4px; }
  .seo-box-title { font-size:11px; letter-spacing:2px; text-transform:uppercase; color:#666666; margin-bottom:12px; }
  .char-bar { height:3px; border-radius:3px; margin-top:5px; transition:width 0.2s; }

  /* BLOG EDITOR */
  .modal-blog { max-width:900px; width:96vw; max-height:92vh; }
  .editor-toolbar { display:flex; flex-wrap:wrap; gap:4px; margin-bottom:8px; padding:8px; background:#F5F5F5; border:1px solid #E5E5E5; border-radius:8px; }
  .tool-btn { background:#FFFFFF; border:1px solid #E5E5E5; color:#333333; padding:5px 10px; border-radius:6px; cursor:pointer; font-size:12px; font-weight:600; transition:all 0.15s; }
  .tool-btn:hover { background:#5B21B6; color:#FFFFFF; border-color:#5B21B6; }
  .tool-sep { width:1px; background:#E5E5E5; margin:2px 4px; }
  .rich-editor { min-height:200px; max-height:300px; overflow-y:auto; background:#FFFFFF; border:1px solid #E5E5E5; border-radius:10px; padding:14px 16px; color:#111111; font-size:14px; line-height:1.7; outline:none; }
  .rich-editor:focus { border-color:#5B21B6; }
  .rich-editor h2 { font-size:20px; font-weight:700; margin:12px 0 6px; color:#111111; }
  .rich-editor h3 { font-size:16px; font-weight:600; margin:10px 0 4px; color:#5B21B6; }
  .rich-editor ul, .rich-editor ol { padding-left:20px; margin:6px 0; }
  .rich-editor li { margin:3px 0; }
  .rich-editor blockquote { border-left:3px solid #5B21B6; padding-left:12px; color:#666666; margin:8px 0; font-style:italic; }
  .rich-editor a { color:#5B21B6; }
  .seo-section { background:#F9F9F9; border:1px solid #E5E5E5; border-radius:10px; padding:16px; margin-top:4px; }
  .seo-section h5 { font-size:11px; letter-spacing:2px; text-transform:uppercase; color:#666666; margin-bottom:12px; }
  .char-count { font-size:11px; color:#999999; text-align:right; margin-top:3px; }
  .char-warn { color:#EA580C; }
  .toggle-row { display:flex; align-items:center; justify-content:space-between; padding:8px 0; }
  .toggle-label { font-size:13px; color:#333333; }
  .toggle-switch { position:relative; width:44px; height:24px; }
  .toggle-switch input { display:none; }
  .toggle-track { position:absolute; inset:0; background:#E5E5E5; border-radius:12px; cursor:pointer; transition:background 0.2s; }
  .toggle-track.on { background:#5B21B6; }
  .toggle-thumb { position:absolute; top:3px; left:3px; width:18px; height:18px; background:white; border-radius:50%; transition:left 0.2s; box-shadow:0 1px 3px rgba(0,0,0,0.2); }
  .toggle-track.on .toggle-thumb { left:23px; }
  /* RECEIPT */
  .receipt-thumb { width:40px; height:40px; border-radius:8px; background:#F5F5F5; border:1px solid #E5E5E5; display:flex; align-items:center; justify-content:center; font-size:18px; cursor:pointer; }

  /* PRODUCT IMAGE */
  .product-thumb { width:44px; height:44px; border-radius:8px; background:#F5F5F5; border:1px solid #E5E5E5; display:flex; align-items:center; justify-content:center; font-size:22px; }

  /* MODAL */
  .modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.5); z-index:200; display:flex; align-items:center; justify-content:center; padding:20px; }
  .modal { background:#FFFFFF; border:1px solid #E5E5E5; border-radius:16px; padding:32px; max-width:550px; width:100%; max-height:90vh; overflow-y:auto; box-shadow:0 8px 32px rgba(0,0,0,0.12); }
  .modal-title { font-family:var(--font-display); font-size:18px; font-weight:700; color:#111111; margin-bottom:24px; }
  .modal-field { margin-bottom:16px; }
  .modal-field label { display:block; font-size:11px; letter-spacing:1.5px; text-transform:uppercase; color:#666666; margin-bottom:7px; font-weight:600; }
  .modal-field input, .modal-field select, .modal-field textarea { width:100%; background:#FFFFFF; border:1px solid #E5E5E5; border-radius:8px; padding:11px 14px; color:#111111; font-family:var(--font-body); font-size:14px; outline:none; transition:border-color 0.2s; }
  .modal-field input:focus, .modal-field select:focus, .modal-field textarea:focus { border-color:#5B21B6; box-shadow:0 0 0 3px rgba(91,33,182,0.1); }
  .modal-field select option { background:#FFFFFF; color:#111111; }
  .modal-actions { display:flex; gap:12px; justify-content:flex-end; margin-top:24px; }
  .modal-cancel { background:#F5F5F5; color:#666666; border:1px solid #E5E5E5; padding:10px 22px; border-radius:8px; cursor:pointer; font-size:14px; transition:all 0.15s; }
  .modal-cancel:hover { background:#E5E5E5; }
  .modal-save { background:#5B21B6; color:#FFFFFF; border:none; padding:10px 22px; border-radius:8px; cursor:pointer; font-size:14px; font-weight:600; transition:all 0.15s; }
  .modal-save:hover { background:#4C1D95; }
  .btn-primary { background:#5B21B6; color:#FFFFFF; border:none; padding:10px 22px; border-radius:8px; cursor:pointer; font-size:14px; font-weight:600; transition:all 0.15s; }
  .btn-primary:hover { background:#4C1D95; }

  /* RECEIPT MODAL */
  .receipt-preview { background:#F5F5F5; border:1px solid #E5E5E5; border-radius:12px; padding:24px; text-align:center; font-size:40px; margin-bottom:16px; }

  /* CUSTOMERS */
  .customer-avatar { width:36px; height:36px; border-radius:50%; background:#5B21B6; display:flex; align-items:center; justify-content:center; font-size:14px; font-weight:700; color:#FFFFFF; }

  .sidebar-hamburger{display:none;flex-direction:column;gap:5px;cursor:pointer;background:#111111;border:none;padding:10px;margin-right:12px;border-radius:8px;min-width:44px;min-height:44px;align-items:center;justify-content:center;}
  .sidebar-hamburger:hover{background:#5B21B6;}
  .sidebar-hamburger span{display:block;width:22px;height:2px;background:#FFFFFF;border-radius:2px;transition:all 0.2s;}
  .sidebar-overlay{display:none;position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:49;}
  @media(max-width:900px){
    .sidebar{transform:translateX(-100%);transition:transform 0.28s ease;z-index:50;}
    .sidebar.open{transform:translateX(0);}
    .sidebar-overlay{display:block;}
    .sidebar-hamburger{display:flex;}
    .main-content{margin-left:0;padding:20px 16px;}
    .table-wrap{overflow-x:auto;}
    .stats-grid{grid-template-columns:1fr 1fr;}
    .section-header{flex-direction:column;align-items:flex-start;gap:12px;}
  }
  @media(max-width:500px){
    .stats-grid{grid-template-columns:1fr;}
    .modal{padding:24px 20px;}
  }
`;

type Tab = "dashboard"|"orders"|"products"|"categories"|"customers"|"blog"|"media"|"menus"|"seo-pages"|"settings"|"pages"|"redirects"|"coupons"|"builder"|"faqadmin"|"staff"|"tax"|"activity"|"security";
type StoreCategory = { id:number; name:string; slug:string; description:string; image:string; parent_id:number|null; active:number; sort_order:number; };
type AdminRole = "super_admin"|"manager"|"writer";
type OrderStatus = "pending"|"confirmed"|"ready_for_pickup"|"dispatched"|"delivered"|"cancelled";
type BlogPost = { id:number; title:string; slug:string; excerpt:string; content:string; category:string; emoji:string; badge:string; badgeText:string; featured_image:string; meta_title:string; meta_description:string; focus_keyword:string; status:"published"|"draft"; featured:boolean; canonical_url:string; faqs:Array<{question:string;answer:string}>; };

function CmsField({
  label, k, siteContent, setSiteContent, area, placeholder, rows }: {
  label: string;
  k: string;
  siteContent: Record<string, string>;
  setSiteContent: (fn: (s: Record<string, string>) => Record<string, string>) => void;
  area?: boolean;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <div className="modal-field">
      <label>{label}</label>
      {area ? (
        <textarea rows={rows || 2} style={{width:"100%",resize:"vertical"}} value={siteContent[k]||""} onChange={e=>setSiteContent(s=>({...s,[k]:e.target.value}))} placeholder={placeholder} />
      ) : (
        <input style={{width:"100%"}} value={siteContent[k]||""} onChange={e=>setSiteContent(s=>({...s,[k]:e.target.value}))} placeholder={placeholder} />
      )}
    </div>
  );
}

type AdminOrderRow = {
  id: string;
  customer: string;
  email: string;
  phone: string;
  items: string;
  total: string;
  status: string;
  date: string;
  receipt: boolean;
  receipt_path?: string;
  address?: string;
  payment?: string;
  payment_reference?: string;
  cancel_reason?: string | null;
  /** Stored at order time (orders.vat_amount) and its stored label (order_tax_snapshots), if any. */
  vat: string;
  taxLabel: string;
};

function mapAdminOrder(o: Record<string, unknown>): AdminOrderRow {
  const created = o.created_at ? new Date(String(o.created_at)).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}) : "—";
  const reasonRaw =
    o.cancel_reason === null || o.cancel_reason === undefined
      ? null
      : String(o.cancel_reason);
  return {
    id: String(o.order_id ?? ""),
    customer: String(o.customer_name ?? ""),
    email: String(o.customer_email ?? ""),
    phone: String(o.customer_phone ?? ""),
    items: String(o.items_list || o.payment_method || "—"),
    total: formatPrice(Number(o.total || 0)),
    status: String(o.status ?? "pending"),
    date: created,
    receipt: !!o.receipt_path,
    receipt_path: String(o.receipt_path || ""),
    address: [o.delivery_address, o.city, o.postcode].filter(Boolean).join(", "),
    payment: String(o.payment_method || ""),
    payment_reference: String(o.payment_reference || ""),
    cancel_reason: reasonRaw,
    vat: formatPrice(Number(o.vat_amount || 0)),
    taxLabel: typeof o.tax_label === "string" && o.tax_label.trim() ? o.tax_label.trim() : "Tax",
  };
}

type OrdersListResponse = {
  orders?: Record<string, unknown>[];
  total?: number;
  page?: number;
  pageSize?: number;
  totalPages?: number;
};

const CUSTOMERS_PAGE_SIZE = 100;

/** Query string for list + export endpoints from an applied filter set. */
function buildOrderParams(f: OrderFilterDraft): URLSearchParams {
  const params = new URLSearchParams();
  const q = f.q.trim();
  if (q) params.set("q", q);
  if (f.status && f.status !== "all") params.set("status", f.status);
  if (f.payment_method && f.payment_method !== "all") params.set("payment_method", f.payment_method);
  if (f.preset === "custom") {
    params.set("preset", "custom");
    params.set("from", f.from);
    params.set("to", f.to);
  } else if (f.preset !== "all") {
    params.set("preset", f.preset);
  }
  return params;
}

export default function AdminPage() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [adminRole, setAdminRole] = useState<AdminRole>("super_admin");
  const [adminName, setAdminName] = useState("Admin");
  const [staffUsers, setStaffUsers] = useState<any[]>([]);
  const [staffForm, setStaffForm] = useState({ name:"", email:"", password:"", role:"writer" });
  const [staffModal, setStaffModal] = useState<any>(null);
  const [staffMsg, setStaffMsg] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [tab, setTab] = useState<Tab>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [adminDropOpen, setAdminDropOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [ordersReady, setOrdersReady] = useState(false);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState("");
  const [productsReady, setProductsReady] = useState(false);
  const [adminBanner, setAdminBanner] = useState("");
  const [cancelDialogOrderId, setCancelDialogOrderId] = useState<string | null>(null);
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersPageSize, setOrdersPageSize] = useState(25);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersTotalPages, setOrdersTotalPages] = useState(1);
  const [ordersDraft, setOrdersDraft] = useState<OrderFilterDraft>(EMPTY_ORDER_FILTERS);
  const [ordersExporting, setOrdersExporting] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [recentOrders, setRecentOrders] = useState<AdminOrderRow[]>([]);
  // Applied (server-side) query: page, size and the filters last sent to the API.
  const ordersQueryRef = useRef<{ page: number; pageSize: number; filters: OrderFilterDraft }>({ page: 1, pageSize: 25, filters: EMPTY_ORDER_FILTERS });
  const ordersReqRef = useRef(0);
  const [receiptModal, setReceiptModal] = useState<{ id: string; url: string }|null>(null);
  const [detailOrderId, setDetailOrderId] = useState<string|null>(null);
  const [productModal, setProductModal] = useState<any|null|"new">(null);
  const [editProduct, setEditProduct] = useState({ name:"", slug:"", category:"", price:"", track_inventory:1 as number, stock_quantity:0 as number | null, image:"", short_description:"", full_description:"", features:"", seo_title:"", meta_description:"", focus_keyword:"", active:1 as number, tax_class_id:"" as string, requires_shipping:1 as number, product_type:"physical" as string });
  const [taxClassOptions, setTaxClassOptions] = useState<Array<{ id:number; name:string; active:number|boolean }>>([]);
  const [taxClassOptionsError, setTaxClassOptionsError] = useState("");
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const [categoryModal, setCategoryModal] = useState<StoreCategory|"new"|null>(null);
  const [editCategory, setEditCategory] = useState({ name:"", slug:"", description:"", image:"", active:1 as number, sort_order:"0" });
  const [catImgUploading, setCatImgUploading] = useState(false);
  const [categoryMsg, setCategoryMsg] = useState("");
  const categorySeoSaveRef = useRef<(() => Promise<boolean>) | null>(null);
  const [categoriesError, setCategoriesError] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  const [heroImgUploading, setHeroImgUploading] = useState(false);
  const [customers, setCustomers] = useState([] as { name:string; email:string; phone:string; orders:number; spent:string; joined:string; blocked:boolean }[]);
  const [customersTotal, setCustomersTotal] = useState(0);
  const [customersPage, setCustomersPage] = useState(1);
  const [customersTotalPages, setCustomersTotalPages] = useState(1);
  const [customersError, setCustomersError] = useState("");
  const [blacklistRefresh, setBlacklistRefresh] = useState(0);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [couponsError, setCouponsError] = useState("");
  const [couponForm, setCouponForm] = useState({ code:"", type:"percentage", value:"", minimum_order:"0", usage_limit:"", expires_at:"" });
  const [couponMsg, setCouponMsg] = useState("");
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [blogError, setBlogError] = useState("");
  const [blogMsg, setBlogMsg] = useState("");
  const [blogModal, setBlogModal] = useState<BlogPost|"new"|null>(null);
  const [featImgUploading, setFeatImgUploading] = useState(false);
  const [mediaLibOn, setMediaLibOn] = useState(false);
  const [mediaPickerFor, setMediaPickerFor] = useState<null | "product" | "category" | "blog">(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const defaultBlog = { title:"", slug:"", excerpt:"", content:"", category:"Guides", emoji:"📝", badge:"guide", badgeText:"Guide", featured_image:"", meta_title:"", meta_description:"", focus_keyword:"", status:"published" as "published"|"draft", featured:false, canonical_url:"", faqs:[] as Array<{question:string;answer:string}> };
  const [editBlog, setEditBlog] = useState<typeof defaultBlog>(defaultBlog);
  const [productSnap, setProductSnap] = useState<typeof editProduct | null>(null);
  const [blogSnap, setBlogSnap] = useState<typeof defaultBlog | null>(null);
  const [editorGuard, setEditorGuard] = useState<null | { kind: "discard-product" | "discard-blog" | "restore-blog"; message: string; draft?: { savedAt: number; form: Record<string, unknown> } }>(null);
  const productDirty = !!(productModal && productSnap && isFormDirty(productSnap, editProduct));
  const blogDirty = !!(blogModal && blogSnap && isFormDirty(blogSnap, editBlog));

  // Site Content
  const [siteContent, setSiteContent] = useState<Record<string,string>>({});
  // Shipping flag (BATCH-12) from the already-loaded site_content; absent key = off.
  const shippingEnabled = siteContent.shipping_enabled === "1";
  const [contentSaving, setContentSaving] = useState(false);
  const [contentMsg, setContentMsg] = useState("");
  const [activePage, setActivePage] = useState("home");
  const [faviconUploading, setFaviconUploading] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [waIconUploading, setWaIconUploading] = useState(false);
  const [ogImgUploading, setOgImgUploading] = useState(false);
  const [heroSlideUploading, setHeroSlideUploading] = useState<number | null>(null);

  // Page Builder
  type SectionItem = { key:string; label:string; page:string; order:number; visible:boolean; data:any; };
  const [sections, setSections] = useState<SectionItem[]>([]);
  const [sectionsError, setSectionsError] = useState("");
  const [builderPage, setBuilderPage] = useState("home");
  const [sectionModal, setSectionModal] = useState<SectionItem|null>(null);
  const [sectionEditing, setSectionEditing] = useState<any>({});
  const [sectionMsg, setSectionMsg] = useState("");

  // FAQs
  type FAQ = { id:number; question:string; answer:string; category:string; sort_order:number; is_visible:number; };
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [faqsError, setFaqsError] = useState("");
  const [faqModal, setFaqModal] = useState<FAQ|"new"|null>(null);
  const [editFaq, setEditFaq] = useState({ question:"", answer:"", category:"General" });
  const [faqMsg, setFaqMsg] = useState("");
  const [staffError, setStaffError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin-session", { credentials: "same-origin" }).then((r) => r.json());
        if (cancelled) return;
        if (res?.authenticated) {
          setLoggedIn(true);
          setAdminRole((res.role || "super_admin") as AdminRole);
          setAdminName(res.name || "Admin");
        } else {
          setLoggedIn(false);
        }
      } catch {
        if (!cancelled) setLoggedIn(false);
      } finally {
        if (!cancelled) setAuthChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Server-paginated orders. The applied query lives in a ref so refetches
  // (status change, delete, Refresh, Retry) reuse the current page + filters
  // without making loadOrders change identity (the boot effect depends on it).
  const loadOrders = useCallback(async (page?: number, overrides?: { pageSize?: number; filters?: OrderFilterDraft }) => {
    const prev = ordersQueryRef.current;
    const next = {
      page: page ?? prev.page,
      pageSize: overrides?.pageSize ?? prev.pageSize,
      filters: overrides?.filters ?? prev.filters,
    };
    ordersQueryRef.current = next;
    const reqId = ++ordersReqRef.current;
    setOrdersLoading(true);
    setOrdersError("");
    const params = buildOrderParams(next.filters);
    params.set("page", String(next.page));
    params.set("pageSize", String(next.pageSize));
    const res = await adminRequest<OrdersListResponse>(`/api/admin-orders?${params.toString()}`);
    if (reqId !== ordersReqRef.current) return false; // a newer request superseded this one
    setOrdersLoading(false);
    if (!res.ok) {
      setOrdersError(res.errorMessage || "Could not load orders.");
      setOrdersReady(false);
      return false;
    }
    const body = res.data;
    const serverPage = Number(body.page) || next.page;
    const serverSize = Number(body.pageSize) || next.pageSize;
    ordersQueryRef.current = { ...next, page: serverPage, pageSize: serverSize };
    setOrders((Array.isArray(body.orders) ? body.orders : []).map(mapAdminOrder));
    setOrdersTotal(Number(body.total) || 0);
    setOrdersPage(serverPage);
    setOrdersPageSize(serverSize);
    setOrdersTotalPages(Math.max(1, Number(body.totalPages) || 1));
    setOrdersReady(true);
    setOrdersError("");
    return true;
  }, []);

  const loadPendingBadge = useCallback(async () => {
    const res = await adminRequest<{ pending_count?: number }>("/api/admin-orders?badge=1");
    if (res.ok) setPendingCount(Number(res.data.pending_count) || 0);
  }, []);

  const loadRecentOrders = useCallback(async () => {
    const res = await adminRequest<{ orders?: Record<string, unknown>[] }>("/api/admin-orders?recent=1&limit=10");
    if (res.ok) setRecentOrders((Array.isArray(res.data.orders) ? res.data.orders : []).map(mapAdminOrder));
  }, []);

  const refreshOrderData = useCallback(async () => {
    await Promise.all([loadOrders(), loadPendingBadge(), loadRecentOrders()]);
  }, [loadOrders, loadPendingBadge, loadRecentOrders]);

  const loadCustomers = useCallback(async (page = 1) => {
    setCustomersError("");
    const res = await adminRequest<{ customers?: Record<string, unknown>[]; total?: number; page?: number; totalPages?: number }>(
      `/api/admin-orders?customers=1&page=${page}&pageSize=${CUSTOMERS_PAGE_SIZE}`
    );
    if (!res.ok) {
      setCustomersError(res.errorMessage || "Could not load customers.");
      return false;
    }
    const rows = Array.isArray(res.data.customers) ? res.data.customers : [];
    setCustomers(rows.map((c) => ({
      name: String(c.customer_name || ""),
      email: String(c.customer_email || ""),
      phone: String(c.customer_phone || ""),
      orders: Number(c.order_count) || 0,
      spent: formatPrice(Number(c.total_spent) || 0),
      joined: c.first_order ? new Date(String(c.first_order)).toLocaleDateString("en-GB",{month:"short",year:"numeric"}) : "—",
      blocked: c.blocked === true,
    })));
    setCustomersTotal(Number(res.data.total) || 0);
    setCustomersPage(Number(res.data.page) || page);
    setCustomersTotalPages(Math.max(1, Number(res.data.totalPages) || 1));
    return true;
  }, []);

  const applyOrderFilters = () => {
    if (validateOrderFilters(ordersDraft)) return;
    void loadOrders(1, { filters: { ...ordersDraft, q: ordersDraft.q.trim() } });
  };

  const clearOrderFilters = () => {
    setOrdersDraft(EMPTY_ORDER_FILTERS);
    void loadOrders(1, { filters: EMPTY_ORDER_FILTERS });
  };

  // Global admin search (Ctrl/Cmd+K): switch tab and, for orders/customers, apply the server-side search filter.
  const handleSearchNavigate = (target: AdminSearchTarget) => {
    setAdminDropOpen(false);
    setSidebarOpen(false);
    if (target.kind === "order" || target.kind === "customer") {
      if (adminRole === "writer") return;
      const filters = { ...EMPTY_ORDER_FILTERS, q: target.kind === "order" ? target.orderId : target.email };
      setOrdersDraft(filters);
      void loadOrders(1, { filters });
      setTab("orders");
      if (target.kind === "order") setDetailOrderId(target.orderId);
      return;
    }
    setTab(target.tab);
  };

  const exportOrdersCsv = async () => {
    setOrdersExporting(true);
    setAdminBanner("");
    try {
      const params = buildOrderParams(ordersQueryRef.current.filters);
      const response = await fetch(`/api/admin-orders-export?${params.toString()}`, { credentials: "same-origin" });
      if (response.status === 401 || response.status === 403) {
        setAdminBanner("Your session expired. Please sign in again.");
        return;
      }
      if (!response.ok) {
        setAdminBanner("Could not export orders.");
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = /filename="?([^";]+)"?/i.exec(response.headers.get("Content-Disposition") || "")?.[1] || "orders.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      if (response.headers.get("X-Export-Truncated") === "1") {
        setAdminBanner(`Export was capped at ${response.headers.get("X-Export-Cap") || "10000"} of ${response.headers.get("X-Export-Total") || "more"} matching orders. Narrow the filters to export the rest.`);
      }
    } catch {
      setAdminBanner("Network error. Could not export orders.");
    } finally {
      setOrdersExporting(false);
    }
  };

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError("");
    const res = await adminFetchList("/api/admin-products");
    setProductsLoading(false);
    if (!res.ok) {
      setProductsError(res.errorMessage || "Could not load products.");
      setProductsReady(false);
      return false;
    }
    setProducts(res.data);
    setProductsReady(true);
    setProductsError("");
    return true;
  }, []);

  const loadCategories = useCallback(async () => {
    setCategoriesError("");
    const res = await adminFetchList<StoreCategory>("/api/categories");
    if (!res.ok) {
      setCategoriesError(res.errorMessage || "Could not load categories.");
      return false;
    }
    setCategories(res.data);
    setCategoriesError("");
    return true;
  }, []);

  const loadBlog = useCallback(async () => {
    setBlogError("");
    const res = await adminFetchList<BlogPost>("/api/blog");
    if (!res.ok) {
      setBlogError(res.errorMessage || "Could not load blog posts.");
      return false;
    }
    setBlogPosts(res.data);
    setBlogError("");
    return true;
  }, []);

  const loadCoupons = useCallback(async () => {
    setCouponsError("");
    const res = await adminFetchList("/api/coupons");
    if (!res.ok) {
      setCouponsError(res.errorMessage || "Could not load coupons.");
      return false;
    }
    setCoupons(res.data);
    setCouponsError("");
    return true;
  }, []);

  const loadSections = useCallback(async (pageName: string = "home") => {
    setSectionsError("");
    const res = await adminFetchList<SectionItem>(`/api/sections?page=${encodeURIComponent(pageName)}&all=1`);
    if (!res.ok) {
      setSectionsError(res.errorMessage || "Could not load sections.");
      return false;
    }
    setSections(res.data);
    setSectionsError("");
    return true;
  }, []);

  const loadFaqs = useCallback(async () => {
    setFaqsError("");
    const res = await adminFetchList<FAQ>("/api/faqs?admin=true");
    if (!res.ok) {
      setFaqsError(res.errorMessage || "Could not load FAQs.");
      return false;
    }
    setFaqs(res.data);
    setFaqsError("");
    return true;
  }, []);

  const loadTaxClassOptions = useCallback(async () => {
    setTaxClassOptionsError("");
    const res = await adminFetchList<{ id:number; name:string; active:number|boolean }>("/api/admin-products?tax_classes=1");
    if (!res.ok) {
      setTaxClassOptions([]);
      setTaxClassOptionsError(res.errorMessage || "Could not load tax classes.");
      return false;
    }
    setTaxClassOptions(res.data);
    return true;
  }, []);

  const loadStaff = useCallback(async () => {
    setStaffError("");
    const res = await adminFetchList("/api/admin-staff");
    if (!res.ok) {
      setStaffError(res.errorMessage || "Could not load staff.");
      return false;
    }
    setStaffUsers(res.data);
    setStaffError("");
    return true;
  }, []);

  // Boot loads (same trigger as parent: loggedIn + adminRole). Finding 41 left as-is —
  // splitting staff out of this effect adds a react-hooks/set-state-in-effect finding.
  useEffect(() => {
    if (!loggedIn) return;
    // F95: stage loaders (≤4 / group) so DB pool queueLimit is not overflowed.
    void (async () => {
      if (adminRole === "super_admin" || adminRole === "manager") {
        await Promise.all([loadProducts(), loadOrders(), loadPendingBadge(), loadRecentOrders()]);
        await Promise.all([loadCustomers(1), loadCategories(), loadCoupons(), loadBlog()]);
      } else { await loadBlog(); }
      const g3: Array<Promise<unknown>> = [loadSections("home"), loadFaqs(), fetch("/api/site-content?page=all").then(r => r.json()).then(d => { if (d && typeof d === "object") setSiteContent(d); }).catch(() => {})];
      if (adminRole === "super_admin") g3.push(loadStaff());
      await Promise.all(g3);
    })();
  }, [loggedIn, adminRole, loadOrders, loadPendingBadge, loadRecentOrders, loadCustomers, loadProducts, loadCategories, loadBlog, loadCoupons, loadSections, loadFaqs, loadStaff]);

  useEffect(() => {
    if (!loggedIn) return;
    fetch("/api/admin-media?page=1", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((d) => setMediaLibOn(!!d?.enabled))
      .catch(() => setMediaLibOn(false));
  }, [loggedIn]);

  // Refresh all site_content (incl. OG + WhatsApp icon) when Site Settings opens
  useEffect(() => {
    if (!loggedIn || tab !== "settings") return;
    fetch("/api/site-content?page=all")
      .then((r) => r.json())
      .then((d) => {
        if (d && typeof d === "object") setSiteContent(d);
      })
      .catch(() => {});
  }, [loggedIn, tab]);

  // Helper: pass role in all admin API headers (SSR-safe)
  const getRoleHeaders = () => ({});

  const setSiteContentAndClearMsg = (fn: (s: Record<string, string>) => Record<string, string>) => {
    setContentMsg("");
    setSiteContent(fn);
  };

  const saveContent = async (keys: string[]) => {
    setContentSaving(true); setContentMsg("");
    const updates = keys.map(k => ({ key: k, value: siteContent[k] || "" }));
    const res = await adminRequest("/api/site-content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ updates }),
    });
    setContentSaving(false);
    if (res.ok) {
      setContentMsg("Saved");
    } else {
      setContentMsg(res.errorMessage || "Save failed");
    }
  };

  const uploadFaviconAdmin = async (file: File) => {
    setFaviconUploading(true);
    try {
      const base64 = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result as string);
        r.onerror = rej;
        r.readAsDataURL(file);
      });
      const data = await fetch("/api/upload-favicon", {
        method: "POST",
        credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file: base64, name: file.name }) }).then((r) => r.json());
      if (data.url) {
        setSiteContent((s) => ({ ...s, favicon_url: data.url }));
        await fetch("/api/site-content", {
          method: "POST",
          credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: "favicon_url", value: data.url }) });
        setContentMsg("✅ Favicon uploaded!");
      } else {
        setContentMsg(`❌ ${data.error || "Upload failed"}`);
      }
    } catch {
      setContentMsg("❌ Upload failed");
    }
    setFaviconUploading(false);
    setTimeout(() => setContentMsg(""), 3000);
  };

  const uploadLogoAdmin = async (file: File) => {
    setLogoUploading(true);
    try {
      const base64 = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(file); });
      const data = await fetch("/api/upload", {
        method: "POST",
        credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file: base64, name: file.name, folder: `${CLOUDINARY_FOLDER}/logo` }) }).then(r => r.json());
      if (data.path) {
        setSiteContent(s => ({ ...s, site_logo_url: data.path }));
        await fetch("/api/site-content", {
          method: "POST",
          credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: "site_logo_url", value: data.path }) });
        setContentMsg("✅ Logo saved!");
      } else {
        setContentMsg(`❌ ${data.error || "Upload failed"}`);
      }
    } catch { setContentMsg("❌ Upload failed"); }
    setLogoUploading(false);
    setTimeout(() => setContentMsg(""), 3000);
  };

  const uploadHeroSlideAdmin = async (slideNum: number, file: File) => {
    const key = `hero_slide_${slideNum}`;
    setHeroSlideUploading(slideNum);
    try {
      const base64 = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result as string);
        r.onerror = rej;
        r.readAsDataURL(file);
      });
      const data = await fetch("/api/upload", {
        method: "POST",
        credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file: base64, name: file.name, folder: `${CLOUDINARY_FOLDER}/hero-slides` }) }).then((r) => r.json());
      if (data.path) {
        setSiteContent((s) => ({ ...s, [key]: data.path }));
        await fetch("/api/site-content", {
          method: "POST",
          credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key, value: data.path }) });
        setContentMsg(`✅ Slide ${slideNum} saved!`);
      } else {
        setContentMsg(`❌ ${data.error || "Upload failed"}`);
      }
    } catch {
      setContentMsg("❌ Upload failed");
    }
    setHeroSlideUploading(null);
    setTimeout(() => setContentMsg(""), 3000);
  };

  const uploadWhatsAppIconAdmin = async (file: File) => {
    setWaIconUploading(true);
    try {
      const base64 = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(file); });
      const data = await fetch("/api/upload", {
        method: "POST",
        credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file: base64, name: file.name, folder: `${CLOUDINARY_FOLDER}/whatsapp-icon` }) }).then(r => r.json());
      if (data.path) {
        const url = `${data.path}${data.path.includes("?") ? "&" : "?"}v=${Date.now()}`;
        setSiteContent(s => ({ ...s, whatsapp_icon_url: url }));
        await fetch("/api/site-content", {
          method: "POST",
          credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: "whatsapp_icon_url", value: url }) });
        setContentMsg("✅ WhatsApp icon saved!");
      } else {
        setContentMsg(`❌ ${data.error || "Upload failed"}`);
      }
    } catch { setContentMsg("❌ Upload failed"); }
    setWaIconUploading(false);
    setTimeout(() => setContentMsg(""), 3000);
  };

  const uploadOgImageAdmin = async (file: File) => {
    setOgImgUploading(true);
    try {
      const base64 = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result as string);
        r.onerror = rej;
        r.readAsDataURL(file);
      });
      const data = await fetch("/api/upload", {
        method: "POST",
        credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file: base64, name: file.name, folder: `${CLOUDINARY_FOLDER}/og` }) }).then((r) => r.json());
      if (data.path) {
        const url = `${data.path}${data.path.includes("?") ? "&" : "?"}v=${Date.now()}`;
        setSiteContent((s) => ({ ...s, og_default_image: url }));
        await fetch("/api/site-content", {
          method: "POST",
          credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: "og_default_image", value: url }) });
        setContentMsg("✅ OG image saved!");
      } else {
        setContentMsg(`❌ ${data.error || "Upload failed"}`);
      }
    } catch {
      setContentMsg("❌ Upload failed");
    }
    setOgImgUploading(false);
    setTimeout(() => setContentMsg(""), 3000);
  };

  const handleLogin = async () => {
    try {
      const res = await fetch("/api/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username, password }),
      }).then(r => r.json());
      if (res.success) {
        localStorage.removeItem("sAdminSession");
        localStorage.removeItem("sAdminRole");
        localStorage.removeItem("sAdminName");
        setAdminRole((res.role || "super_admin") as AdminRole);
        setAdminName(res.name || "Admin");
        setLoggedIn(true);
        setAuthChecking(false);
        setLoginError("");
      } else {
        setLoginError("❌ Incorrect username or password");
      }
    } catch {
      setLoginError("❌ Login failed. Please try again.");
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/admin-logout", { method: "POST", credentials: "same-origin" });
    } catch { /* ignore */ }
    localStorage.removeItem("sAdminSession");
    localStorage.removeItem("sAdminRole");
    localStorage.removeItem("sAdminName");
    setLoggedIn(false);
    setAdminRole("super_admin");
  };

  const saveStaff = async () => {
    if (!staffForm.name||!staffForm.email) { setStaffMsg("❌ Name and email required"); return; }
    if (staffModal==="new" && !staffForm.password) { setStaffMsg("❌ Password required"); return; }
    const method = staffModal==="new" ? "POST" : "PUT";
    const body = staffModal==="new" ? staffForm : { ...staffForm, id: staffModal.id };
    const res = await adminRequest("/api/admin-staff", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      setStaffMsg("✅ Saved!");
      setStaffModal(null);
      await loadStaff();
    } else {
      setStaffMsg(`❌ ${res.errorMessage || "Failed"}`);
      setAdminBanner(res.errorMessage || "Could not save staff.");
      await loadStaff();
    }
    setTimeout(()=>setStaffMsg(""),3000);
  };

  const deleteStaff = async (id:number) => {
    if (!confirm("Delete this staff user?")) return;
    setAdminBanner("");
    const res = await adminRequest(`/api/admin-staff?id=${id}`, { method: "DELETE" });
    if (!res.ok) {
      setAdminBanner(res.errorMessage || "Could not delete staff.");
      setStaffMsg(`❌ ${res.errorMessage || "Delete failed"}`);
      await loadStaff();
      return;
    }
    setStaffMsg("✅ Staff deleted");
    await loadStaff();
    setTimeout(()=>setStaffMsg(""),3000);
  };

  const updateStatus = async (
    id: string,
    status: OrderStatus,
    cancelFields?: {
      cancel_reason_code: CancelPresetCode;
      cancel_reason_note?: string;
    },
    shippingFields?: DispatchShipping
  ) => {
    if (status === "cancelled" && !cancelFields) {
      setDetailOrderId(null);
      setCancelDialogOrderId(id);
      return;
    }
    const previous = orders;
    setOrders(orders.map(o => o.id === id ? { ...o, status } : o));
    setDetailOrderId(null);
    setAdminBanner("");
    const body: Record<string, unknown> = { order_id: id, status };
    if (cancelFields) {
      body.cancel_reason_code = cancelFields.cancel_reason_code;
      if (cancelFields.cancel_reason_note !== undefined) {
        body.cancel_reason_note = cancelFields.cancel_reason_note;
      }
    }
    // Dispatch courier / tracking number (only ever supplied by the drawer while shipping is enabled).
    if (status === "dispatched" && shippingFields) {
      if (shippingFields.courier_id !== undefined) body.courier_id = shippingFields.courier_id;
      if (shippingFields.tracking_number) body.tracking_number = shippingFields.tracking_number;
      if (shippingFields.rider_id !== undefined) body.rider_id = shippingFields.rider_id;
    }
    const res = await adminRequest("/api/admin-orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      setOrders(previous);
      const code =
        res.data && typeof res.data === "object"
          ? (res.data as { code?: unknown }).code
          : undefined;
      if (code === CANCEL_COLUMN_MISSING) {
        setAdminBanner(CANCEL_COLUMN_MISSING_MESSAGE);
      } else {
        setAdminBanner(res.errorMessage || "Could not update order status.");
      }
      // Refetch so the list shows server truth (e.g. cancelled) after a 409.
      void refreshOrderData();
      return;
    }
    await refreshOrderData();
    if (status === "cancelled") {
      void loadCoupons();
    }
  };

  const confirmCancelOrder = async (payload: {
    cancel_reason_code: CancelPresetCode;
    cancel_reason_note?: string;
  }) => {
    if (!cancelDialogOrderId) return;
    const id = cancelDialogOrderId;
    setCancelSubmitting(true);
    await updateStatus(id, "cancelled", payload);
    setCancelSubmitting(false);
    setCancelDialogOrderId(null);
  };

  const deleteOrder = async (orderId: string, total: string, status: string) => {
    const amountNum = parseFloat((total||"0").replace("Rs.","").replace("£","").replace(",",""));
    const isRevenue = ["confirmed","dispatched","delivered"].includes(status);
    const msg = `⚠️ Delete order ${orderId}?\n\nAmount: ${total}\nStatus: ${status.toUpperCase()}${isRevenue ? `\n\n💰 This will reverse ${formatPrice(amountNum)} from confirmed revenue.` : ""}\n\nThis cannot be undone.`;
    if (!confirm(msg)) return;
    setAdminBanner("");
    const res = await adminRequest("/api/admin-orders", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order_id: orderId }),
    });
    if (!res.ok) {
      setAdminBanner(res.errorMessage || "Delete failed.");
      return;
    }
    setDetailOrderId(null);
    await refreshOrderData();
    void loadCoupons();
  };

  const toSlug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

  const handleFeatImg = async (file: File) => {
    setFeatImgUploading(true);
    try {
      const base64 = await new Promise<string>((resolve,reject) => { const r=new FileReader(); r.onload=()=>resolve(r.result as string); r.onerror=reject; r.readAsDataURL(file); });
      const res = await fetch("/api/upload",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file:base64,name:file.name})}).then(r=>r.json());
      if (res.path) setEditBlog(p=>({...p,featured_image:res.path}));
    } catch {}
    setFeatImgUploading(false);
  };

  const execCmd = useCallback((cmd: string, val?: string) => {
    try {
      document.execCommand(cmd, false, val ?? undefined);
    } catch (_) {}
    const html = editorRef.current?.innerHTML ?? "";
    if (html) setEditBlog(p=>({...p, content: html}));
  }, []);

  const requestCloseProduct = () => { if (productDirty) setEditorGuard({ kind: "discard-product", message: "Discard unsaved changes?" }); else { setProductModal(null); setProductSnap(null); } };
  const requestCloseBlog = () => { if (blogDirty) setEditorGuard({ kind: "discard-blog", message: "Discard unsaved changes?" }); else { setBlogModal(null); setBlogSnap(null); } };
  const offerBlogRestore = (id: number | "new") => { try { const draft = readBlogDraft(window.localStorage, id); if (draft) setEditorGuard({ kind: "restore-blog", message: `Restore unsaved draft from ${formatDraftTime(draft.savedAt)}?`, draft }); } catch {} };
  useEffect(() => {
    if (!blogModal || !blogDirty) return;
    const id = blogModal === "new" ? "new" as const : (blogModal as BlogPost).id;
    const tick = () => { try { writeBlogDraft(window.localStorage, id, { ...editBlog }); } catch {} };
    const t = window.setInterval(tick, 10000); const d = window.setTimeout(tick, 800);
    return () => { window.clearInterval(t); window.clearTimeout(d); };
  }, [blogModal, blogDirty, editBlog]);
  const saveBlog = async () => {
    const content = editorRef.current?.innerHTML || editBlog.content;
    const payload = { ...editBlog, content };
    const isNew = blogModal === "new";
    const res = await adminRequest("/api/blog", {
      method: isNew ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(isNew ? payload : { ...payload, id: (blogModal as BlogPost).id }),
    });
    if (res.ok) {
      setBlogMsg(isNew ? "✅ Post published!" : "✅ Post updated!");
      try { clearBlogDraft(window.localStorage, isNew ? "new" : (blogModal as BlogPost).id); } catch {}
      setBlogModal(null); setBlogSnap(null);
      await loadBlog();
    } else {
      setBlogMsg(`❌ ${res.errorMessage || "Save failed"}`);
      setAdminBanner(res.errorMessage || "Could not save blog post.");
      await loadBlog();
    }
    setTimeout(()=>setBlogMsg(""),3000);
  };

  const deleteBlog = async (id: number) => {
    if (!confirm("Delete this blog post?")) return;
    setAdminBanner("");
    const res = await adminRequest(`/api/blog?id=${id}`, { method: "DELETE" });
    if (!res.ok) {
      setBlogMsg(`❌ ${res.errorMessage || "Delete failed"}`);
      setAdminBanner(res.errorMessage || "Could not delete blog post.");
      await loadBlog();
      setTimeout(()=>setBlogMsg(""),3000);
      return;
    }
    setBlogMsg("✅ Post deleted");
    await loadBlog();
    setTimeout(()=>setBlogMsg(""),3000);
  };

  const deleteProduct = async (id: number) => {
    const product = products.find((p) => p.id === id);
    const name = String(product?.name || `product #${id}`);
    let confirmMsg = `Delete "${name}"?`;
    if (products.length === 1) {
      confirmMsg += "\n\nWarning: deleting the last product re-seeds demo products.";
    }
    if (!confirm(confirmMsg)) return;
    setAdminBanner("");
    const res = await adminRequest(`/api/admin-products?id=${id}`, { method: "DELETE" });
    if (!res.ok) {
      setAdminBanner(res.errorMessage || "Could not delete product.");
      return;
    }
    await loadProducts();
  };


  const handleProductImage = async (file: File) => {
    setImageUploading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await fetch("/api/upload", {
        method: "POST",
        credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file: base64, name: file.name }) }).then(r => r.json());
      if (res.path) setEditProduct(p => ({ ...p, image: res.path }));
    } catch {}
    setImageUploading(false);
  };

  const saveProduct = async () => {
    const slug = (editProduct.slug || toSlug(editProduct.name)).trim();
    if (!editProduct.name.trim()) return;
    if (!slug) return;
    const trackInventory = editProduct.track_inventory === 0 ? 0 : 1;
    if (trackInventory === 1) {
      const qty = editProduct.stock_quantity;
      if (qty === null || qty === undefined || !Number.isInteger(Number(qty)) || Number(qty) < 0) {
        alert("Stock quantity must be a whole number of 0 or greater");
        return;
      }
    }
    const payload = {
      name: editProduct.name,
      slug,
      description: editProduct.short_description || "",
      price: parsePrice(editProduct.price),
      category: editProduct.category,
      badge: null,
      image: editProduct.image || null,
      track_inventory: trackInventory,
      stock_quantity: trackInventory === 1 ? Number(editProduct.stock_quantity ?? 0) : null,
      short_description: editProduct.short_description || "",
      full_description: editProduct.full_description || "",
      features: editProduct.features || "",
      seo_title: editProduct.seo_title || "",
      meta_description: editProduct.meta_description || "",
      focus_keyword: editProduct.focus_keyword || "",
      active: editProduct.active === 0 ? 0 : 1,
      // Only sent when the class list loaded, so a failed/missing tax setup can never wipe a product's class.
      ...(taxClassOptions.length > 0
        ? { tax_class_id: editProduct.tax_class_id === "" ? null : Number(editProduct.tax_class_id) }
        : {}),
      // Only sent while shipping is enabled (the checkbox is only shown then); otherwise the payload is unchanged.
      ...(shippingEnabled ? { requires_shipping: editProduct.requires_shipping === 0 ? 0 : 1 } : {}),
      product_type: editProduct.product_type || "physical",
    };
    setAdminBanner("");
    if (productModal === "new") {
      const res = await adminRequest<{ id?: number }>("/api/admin-products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) { setAdminBanner(res.errorMessage || "Could not save product."); return; }
    } else if (productModal) {
      const res = await adminRequest("/api/admin-products", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, id: productModal.id, active: editProduct.active === 0 ? 0 : 1 }),
      });
      if (!res.ok) { setAdminBanner(res.errorMessage || "Could not save product."); return; }
    }
    setProductModal(null); setProductSnap(null);
    await loadProducts();
  };

  const openEditProduct = (p: any) => {
    const rawPrice = p.price != null && p.price !== "" ? String(parsePrice(p.price)) : "";
    const tracked = !(p.track_inventory === 0 || p.track_inventory === false || p.track_inventory === "0");
    const qtyRaw = p.stock_quantity;
    const qtyNum = qtyRaw === null || qtyRaw === undefined || qtyRaw === "" ? 0 : Number(qtyRaw);
    const next = { name:p.name||"", slug:p.slug||toSlug(p.name||""), category:p.category||defaultProductCategory(), price:rawPrice, track_inventory: tracked ? 1 : 0, stock_quantity: tracked ? (Number.isFinite(qtyNum) ? qtyNum : 0) : null, image:p.image||"", short_description:p.short_description||"", full_description:p.full_description||"", features:p.features||"", seo_title:p.seo_title||"", meta_description:p.meta_description||"", focus_keyword:p.focus_keyword||"", active: (p.active === 0 || p.active === false || p.active === "0") ? 0 : 1, tax_class_id: p.tax_class_id != null && Number(p.tax_class_id) > 0 ? String(p.tax_class_id) : "", requires_shipping: (p.requires_shipping === 0 || p.requires_shipping === false || p.requires_shipping === "0") ? 0 : 1, product_type: (p.product_type === "digital" || p.product_type === "service") ? p.product_type : "physical" };
    setEditProduct(next); setProductSnap(snapshotForm(next));
    void loadTaxClassOptions();
    if (categories.length === 0) void loadCategories();
    setProductModal(p);
  };

  const openNewProduct = () => {
    const next = { name:"", slug:"", category:defaultProductCategory(), price:"", track_inventory:1, stock_quantity:0, image:"", short_description:"", full_description:"", features:"", seo_title:"", meta_description:"", focus_keyword:"", active:1, tax_class_id:"", requires_shipping:1, product_type:"physical" };
    setEditProduct(next); setProductSnap(snapshotForm(next));
    void loadTaxClassOptions();
    if (categories.length === 0) void loadCategories();
    setProductModal("new");
  };


  const toggleProductActive = async (p: { id: number; active?: number | boolean | string }) => {
    const currentlyInactive = p.active === 0 || p.active === false || p.active === "0";
    const next = currentlyInactive ? 1 : 0;
    setAdminBanner("");
    const res = await adminRequest<{ active?: number }>("/api/admin-products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id, active: next }),
    });
    if (!res.ok) {
      setAdminBanner(res.errorMessage || "Failed to update product status");
      return;
    }
    await loadProducts();
  };


  const productCategoryOptions = (currentName: string) =>
    buildProductCategoryOptions(categories, currentName);

  const defaultProductCategory = () =>
    categories.find(c => Number(c.active) !== 0)?.name || "";

  const handleCategoryImage = async (file: File) => {
    setCatImgUploading(true);
    try {
      const reader = new FileReader();
      const base64: string = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await fetch("/api/upload", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file: base64, name: file.name }),
      }).then(r => r.json());
      if (res.path) setEditCategory(c => ({ ...c, image: res.path }));
      else if (res.error) alert(res.error);
    } catch {
      alert("Image upload failed");
    }
    setCatImgUploading(false);
  };

  const saveCategory = async () => {
    const name = editCategory.name.trim();
    if (!name) return;
    const isNew = categoryModal === "new";
    const payload: Record<string, unknown> = {
      name,
      description: editCategory.description || "",
      image: editCategory.image || "",
      active: editCategory.active === 0 ? 0 : 1,
      sort_order: Number(editCategory.sort_order) || 0,
    };
    if (isNew) {
      if (editCategory.slug.trim()) payload.slug = editCategory.slug.trim();
    } else {
      // Preserve slug identity unless operator edited it
      const original = categoryModal as StoreCategory;
      if (editCategory.slug.trim() && editCategory.slug.trim() !== original.slug) {
        payload.slug = editCategory.slug.trim();
      }
      payload.id = original.id;
    }
    setAdminBanner("");
    const res = await adminRequest("/api/categories", {
      method: isNew ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      setAdminBanner(res.errorMessage || "Failed to save category");
      setCategoryMsg("");
      await loadCategories();
      return;
    }
    if (adminRole === "super_admin" && categorySeoSaveRef.current) {
      const seoOk = await categorySeoSaveRef.current();
      if (!seoOk) return;
    }
    setCategoryModal(null);
    setCategoryMsg(isNew ? "Category created." : "Category updated.");
    await loadCategories();
  };

  const deleteCategory = async (id: number) => {
    if (!confirm("Delete this category?")) return;
    setAdminBanner("");
    const res = await adminRequest(`/api/categories?id=${id}`, { method: "DELETE" });
    if (!res.ok) {
      setAdminBanner(res.errorMessage || "Failed to delete category");
      await loadCategories();
      return;
    }
    setCategoryMsg("Category deleted.");
    await loadCategories();
  };

  const toggleCategoryActive = async (c: StoreCategory) => {
    const next = Number(c.active) === 0 ? 1 : 0;
    setAdminBanner("");
    const res = await adminRequest("/api/categories", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, active: next }),
    });
    if (!res.ok) {
      setAdminBanner(res.errorMessage || "Failed to update category status");
      await loadCategories();
      return;
    }
    await loadCategories();
  };

  const statusClass = (s: string) => `status-badge status-${s}`;

  if (authChecking) {
    return (
      <div style={{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:"#0a0a0f",color:"rgba(255,255,255,0.6)",fontSize:14}}>
        Checking session…
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <>
        <style>{styles}</style>
        <div className="login-screen">
          <div className="login-box">
            <div className="login-logo">{SITE_NAME_CAPS}</div>
            <div className="login-sub">Admin Panel</div>
            <input className="login-input" type="text" placeholder="Username" value={username} onChange={e => setUsername(e.target.value)} onKeyDown={e => e.key==="Enter" && handleLogin()} />
            <input className="login-input" type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key==="Enter" && handleLogin()} />
            <button className="login-btn" onClick={handleLogin}>Login to Admin Panel</button>
            {loginError && <div className="login-error">{loginError}</div>}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <style>{styles}</style>

      {/* RECEIPT MODAL (url comes from the order detail endpoint, already validated server-side) */}
      {receiptModal && (
        <ReceiptPreviewModal
          orderId={receiptModal.id}
          url={receiptModal.url}
          onClose={() => setReceiptModal(null)}
          onVerifyConfirm={() => { void updateStatus(receiptModal.id,"confirmed"); setReceiptModal(null); }}
        />
      )}

      <AdminGlobalSearch open={searchOpen} onOpenChange={setSearchOpen} onNavigate={handleSearchNavigate} role={adminRole} />

      {/* ORDER DETAIL DRAWER */}
      <OrderDetailDrawer
        orderId={detailOrderId}
        open={!!detailOrderId}
        onClose={() => setDetailOrderId(null)}
        onStatusChange={(id, status, shipping) => { void updateStatus(id, status, undefined, shipping); }}
        shippingEnabled={shippingEnabled}
        onReturned={() => { void refreshOrderData(); void loadCoupons(); }}
        onDelete={(id, total, status) => { void deleteOrder(id, total, status); }}
        canDelete={adminRole === "super_admin"}
        canBlock={adminRole === "super_admin" || adminRole === "manager"}
        onConfirmed={() => { void refreshOrderData(); }}
        onViewReceipt={(id, url) => { setDetailOrderId(null); setReceiptModal({ id, url }); }}
      />

      <CancelOrderDialog
        orderId={cancelDialogOrderId || ""}
        open={!!cancelDialogOrderId}
        submitting={cancelSubmitting}
        onBack={() => {
          if (cancelSubmitting) return;
          setCancelDialogOrderId(null);
        }}
        onConfirm={(payload) => {
          void confirmCancelOrder(payload);
        }}
      />

      {/* PRODUCT MODAL */}
      {productModal && (
        <div className="modal-overlay" onClick={requestCloseProduct}>
          <div className="modal modal-product" onMouseDown={(e)=>e.stopPropagation()} onClick={(e)=>e.stopPropagation()}>
            <div className="modal-title">{productModal === "new" ? "Add New Product" : "Edit Product"}</div>

            {/* Basic Info */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
              <div className="modal-field">
                <label>Product Name *</label>
                <input
                  placeholder="e.g. B1G 1 Year Plan"
                  value={editProduct.name}
                  onChange={e => {
                    const name = e.target.value;
                    setEditProduct(p => {
                      const shouldAuto = productModal === "new" || !p.slug || p.slug === toSlug(p.name);
                      return { ...p, name, slug: shouldAuto ? toSlug(name) : p.slug };
                    });
                  }}
                />
              </div>
              <div className="modal-field">
                <label>Category</label>
                <select value={editProduct.category} onChange={e => setEditProduct({...editProduct,category:e.target.value})}>
                  {productCategoryOptions(editProduct.category).map(c => (
                    <option key={c.value || "select-category"} value={c.value}>{c.label}</option>
                  ))}
                </select>
                {(categories.length === 0 || categoriesError) && (
                  <small style={{display:"block",marginTop:4,fontSize:12,color:"#666"}}>
                    {categoriesError ? <>Could not load categories — <button type="button" onClick={() => { void loadCategories(); }}>Retry</button></> : "Loading categories…"}
                  </small>
                )}
              </div>
            </div>
            <div className="modal-field">
              <label>URL Slug</label>
              <input
                type="text"
                value={editProduct.slug || ""}
                onChange={e => setEditProduct({
                  ...editProduct,
                  slug: e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/(^-|-$)/g, "") })}
                placeholder="e.g. phone-case"
              />
              <small style={{display:"block",marginTop:4,fontSize:11,color:"rgba(255,255,255,0.35)"}}>
                URL: {SITE_URL.replace(/^https?:\/\//, "")}/products/{editProduct.slug || "product-slug"}
              </small>
            </div>
            <div className="modal-field"><label>Price</label><input placeholder="e.g. Rs. 999" value={editProduct.price} onChange={e => setEditProduct({...editProduct,price:e.target.value})} /></div>
            <div className="modal-field" data-tax-class-field="1">
              <label>Tax class</label>
              <select
                value={editProduct.tax_class_id}
                disabled={taxClassOptions.length === 0}
                onChange={e => setEditProduct({...editProduct,tax_class_id:e.target.value})}
              >
                <option value="">Default (Physical goods)</option>
                {taxClassOptions
                  .filter(c => Number(c.active) === 1 || String(c.id) === editProduct.tax_class_id)
                  .map(c => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}{Number(c.active) === 0 ? " (Inactive)" : ""}
                    </option>
                  ))}
              </select>
              {taxClassOptionsError && (
                <small style={{display:"block",marginTop:4,fontSize:11,color:"#DC2626"}}>{taxClassOptionsError}</small>
              )}
            </div>
            <div className="modal-field">
              <label style={{display:"flex",alignItems:"center",gap:10,cursor:"pointer"}}>
                <input
                  type="checkbox"
                  checked={editProduct.track_inventory === 1}
                  onChange={e => setEditProduct({
                    ...editProduct,
                    track_inventory: e.target.checked ? 1 : 0,
                    stock_quantity: e.target.checked ? (editProduct.stock_quantity ?? 0) : null,
                  })}
                />
                Track inventory
              </label>
            </div>
            <ProductTypeField value={editProduct.product_type} onChange={(product_type) => setEditProduct({ ...editProduct, product_type, ...(product_type === "physical" ? {} : { requires_shipping: 0, track_inventory: 0, stock_quantity: null }) })} />
            {shippingEnabled && editProduct.product_type === "physical" ? (
              <div className="modal-field" data-product-requires-shipping="1">
                <label style={{display:"flex",alignItems:"center",gap:10,cursor:"pointer"}}>
                  <input
                    type="checkbox"
                    checked={editProduct.requires_shipping !== 0}
                    onChange={e => setEditProduct({ ...editProduct, requires_shipping: e.target.checked ? 1 : 0 })}
                  />
                  Requires shipping
                </label>
              </div>
            ) : null}
            {editProduct.track_inventory === 1 ? (
              <div className="modal-field">
                <label>Stock Quantity</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={editProduct.stock_quantity ?? 0}
                  onChange={e => {
                    const v = e.target.value;
                    if (v === "") { setEditProduct({ ...editProduct, stock_quantity: 0 }); return; }
                    const n = Number(v);
                    if (!Number.isFinite(n)) return;
                    setEditProduct({ ...editProduct, stock_quantity: Math.max(0, Math.trunc(n)) });
                  }}
                />
              </div>
            ) : (
              <div className="modal-field">
                <small style={{display:"block",fontSize:12,color:"rgba(255,255,255,0.45)"}}>Inventory is not tracked for this product.</small>
              </div>
            )}

            {/* Image */}
            <div className="modal-field">
              <label>Product Image</label>
              <div style={{display:"flex",alignItems:"center",gap:"12px",flexWrap:"wrap"}}>
                {editProduct.image
                  ? <img src={editProduct.image} alt="product" style={{width:60,height:60,objectFit:"cover",borderRadius:8,border:"1px solid rgba(139,0,255,0.3)"}} />
                  : <div style={{width:60,height:60,background:"rgba(139,0,255,0.1)",border:"1px dashed rgba(139,0,255,0.4)",borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center",fontSize:22}}>📦</div>
                }
                <label style={{cursor:"pointer",background:"rgba(139,0,255,0.15)",border:"1px solid rgba(139,0,255,0.35)",padding:"8px 16px",borderRadius:8,fontSize:13,color:"#5B21B6"}}>
                  {imageUploading ? "Uploading..." : "Upload Image"}
                  <input type="file" accept="image/*" style={{display:"none"}} onChange={e => e.target.files?.[0] && handleProductImage(e.target.files[0])} disabled={imageUploading} />
                </label>
                {mediaLibOn && <button type="button" style={{cursor:"pointer",background:"rgba(139,0,255,0.08)",border:"1px solid rgba(139,0,255,0.35)",padding:"8px 14px",borderRadius:8,fontSize:13,color:"#5B21B6"}} onClick={() => setMediaPickerFor("product")}>Choose from library</button>}
                {editProduct.image && <button style={{background:"none",border:"none",color:"rgba(255,100,100,0.7)",cursor:"pointer",fontSize:13}} onClick={() => setEditProduct(p=>({...p,image:""}))}>Remove</button>}
              </div>
            </div>

            {/* Descriptions — TipTap rich text */}
            <div className="modal-field">
              <label>Short Description</label>
              <TipTapEditor
                content={editProduct.short_description || ""}
                onChange={(html) => setEditProduct({ ...editProduct, short_description: html })}
                placeholder="Brief product summary shown on the product page..."
              />
            </div>
            <div className="modal-field">
              <label>Full Description</label>
              <TipTapEditor
                content={editProduct.full_description || ""}
                onChange={(html) => setEditProduct({ ...editProduct, full_description: html })}
                placeholder="Detailed product description for the product page..."
              />
            </div>
            <div className="modal-field">
              <label>Features (one per line)</label>
              <textarea rows={3} placeholder={"✅ 1 Year Streaming Access\n✅ 10,000+ Channels\n✅ Free Setup Support"} value={editProduct.features} onChange={e => setEditProduct({...editProduct,features:e.target.value})} style={{resize:"vertical"}} />
            </div>

            <SeoPanel kind="product" values={{ seo_title: editProduct.seo_title, meta_description: editProduct.meta_description, focus_keyword: editProduct.focus_keyword, name: editProduct.name, slug: editProduct.slug, short_description: editProduct.short_description, full_description: editProduct.full_description }} onChange={(patch) => setEditProduct({ ...editProduct, ...patch })} otherFocusKeywords={products.filter((p) => String(p.id) !== String(productModal === "new" ? "" : productModal?.id || "")).map((p) => String(p.focus_keyword || "")).filter(Boolean)} />

            <div className="modal-field" style={{display:"flex",alignItems:"center",gap:10,marginTop:8,marginBottom:4}}>
              <input type="checkbox" id="product-active" checked={editProduct.active !== 0} onChange={e => setEditProduct({...editProduct, active: e.target.checked ? 1 : 0})} />
              <label htmlFor="product-active" style={{margin:0}}>Active (visible on the public site)</label>
            </div>

            <StickySaveBar dirty={productDirty} saveLabel="Save Product" onSave={() => { void saveProduct(); }} onCancel={requestCloseProduct} saveDisabled={imageUploading} viewHref={productModal !== "new" && editProduct.active !== 0 && editProduct.slug ? `${SITE_URL}/products/${editProduct.slug}` : null} />
          </div>
        </div>
      )}

      {/* CATEGORY MODAL */}
      {categoryModal && (
        <div className="modal-overlay">
          <div className="modal" onMouseDown={(e)=>e.stopPropagation()} onClick={(e)=>e.stopPropagation()}>
            <div className="modal-title">{categoryModal === "new" ? "Add Category" : "Edit Category"}</div>
            <div className="modal-field">
              <label>Name *</label>
              <input
                value={editCategory.name}
                onChange={e => {
                  const name = e.target.value;
                  setEditCategory(c => ({
                    ...c,
                    name,
                    slug: categoryModal === "new" || !c.slug || c.slug === toSlug(c.name) ? toSlug(name) : c.slug,
                  }));
                }}
                placeholder="e.g. Accessories"
              />
            </div>
            <div className="modal-field">
              <label>Slug (optional)</label>
              <input
                value={editCategory.slug}
                onChange={e => setEditCategory({ ...editCategory, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") })}
                placeholder="accessories"
              />
            </div>
            <div className="modal-field">
              <label>Description</label>
              <textarea rows={3} value={editCategory.description} onChange={e => setEditCategory({ ...editCategory, description: e.target.value })} placeholder="Internal notes / future category page copy" />
            </div>
            <div className="modal-field">
              <label>Image</label>
              <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
                {editCategory.image
                  ? <img src={editCategory.image} alt="" style={{width:60,height:60,objectFit:"cover",borderRadius:8}} />
                  : <div style={{width:60,height:60,background:"#F5F5F5",borderRadius:8}} />}
                <label style={{cursor:"pointer",background:"rgba(139,0,255,0.15)",border:"1px solid rgba(139,0,255,0.35)",padding:"8px 16px",borderRadius:8,fontSize:13,color:"#5B21B6"}}>
                  {catImgUploading ? "Uploading..." : "Upload Image"}
                  <input type="file" accept="image/*" style={{display:"none"}} onChange={e => e.target.files?.[0] && handleCategoryImage(e.target.files[0])} disabled={catImgUploading} />
                </label>
                {mediaLibOn && <button type="button" style={{cursor:"pointer",background:"rgba(139,0,255,0.08)",border:"1px solid rgba(139,0,255,0.35)",padding:"8px 14px",borderRadius:8,fontSize:13,color:"#5B21B6"}} onClick={() => setMediaPickerFor("category")}>Choose from library</button>}
                {editCategory.image && <button style={{background:"none",border:"none",color:"rgba(255,100,100,0.7)",cursor:"pointer",fontSize:13}} onClick={() => setEditCategory(c=>({...c,image:""}))}>Remove</button>}
              </div>
            </div>
            <div className="modal-field">
              <label>Sort order</label>
              <input type="number" value={editCategory.sort_order} onChange={e => setEditCategory({ ...editCategory, sort_order: e.target.value })} />
            </div>
            <div className="modal-field" style={{display:"flex",alignItems:"center",gap:10}}>
              <input type="checkbox" id="cat-active" checked={editCategory.active !== 0} onChange={e => setEditCategory({ ...editCategory, active: e.target.checked ? 1 : 0 })} />
              <label htmlFor="cat-active" style={{margin:0}}>Active</label>
            </div>
            {adminRole==="super_admin"&&(
              <CategorySeoSection categoryId={categoryModal==="new"?null:categoryModal.id} categoryName={editCategory.name} categorySlug={editCategory.slug} categoryDescription={editCategory.description} registerSave={(fn)=>{categorySeoSaveRef.current=fn;}} onError={(msg)=>{setAdminBanner(msg);}} />
            )}
            <div className="modal-actions">
              <button className="modal-cancel" onClick={() => setCategoryModal(null)}>Cancel</button>
              <button className="modal-save" onClick={saveCategory} disabled={catImgUploading || !editCategory.name.trim()}>Save Category</button>
            </div>
          </div>
        </div>
      )}

      {/* BLOG MODAL — Rich Editor */}
      {blogModal && (
        <div className="modal-overlay" onClick={requestCloseBlog}>
          <div className="modal modal-blog" onMouseDown={(e)=>e.stopPropagation()} onClick={(e)=>e.stopPropagation()}>
            <div className="modal-title">{blogModal==="new"?"New Blog Post":"Edit Blog Post"}</div>

            {/* Title + Slug */}
            <div className="modal-field"><label>Title *</label><input placeholder="Post title" value={editBlog.title} onChange={e => { const t=e.target.value; setEditBlog(p=>({...p,title:t,slug:p.slug===toSlug(p.title)||p.slug===""?toSlug(t):p.slug})); }} /></div>
            <div className="modal-field"><label>Slug</label><input placeholder="auto-generated-from-title" value={editBlog.slug} onChange={e => setEditBlog(p=>({...p,slug:e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,"-")}))} /></div>

            {/* Featured Image */}
            <div className="modal-field">
              <label>Featured Image</label>
              <div style={{display:"flex",alignItems:"center",gap:"10px",flexWrap:"wrap"}}>
                {editBlog.featured_image && <img src={editBlog.featured_image} alt="" style={{width:80,height:50,objectFit:"cover",borderRadius:6,border:"1px solid rgba(139,0,255,0.3)"}} />}
                <label style={{cursor:"pointer",background:"rgba(139,0,255,0.15)",border:"1px solid rgba(139,0,255,0.35)",padding:"7px 14px",borderRadius:8,fontSize:13,color:"#5B21B6"}}>
                  {featImgUploading?"Uploading...":"Upload Image"}
                  <input type="file" accept="image/*" style={{display:"none"}} onChange={e=>e.target.files?.[0]&&handleFeatImg(e.target.files[0])} disabled={featImgUploading} />
                </label>
                {mediaLibOn && <button type="button" style={{cursor:"pointer",background:"rgba(139,0,255,0.08)",border:"1px solid rgba(139,0,255,0.35)",padding:"7px 12px",borderRadius:8,fontSize:13,color:"#5B21B6"}} onClick={() => setMediaPickerFor("blog")}>Choose from library</button>}
                {editBlog.featured_image && <button type="button" style={{background:"none",border:"none",color:"rgba(255,100,100,0.7)",cursor:"pointer",fontSize:12}} onClick={()=>setEditBlog(p=>({...p,featured_image:""}))}>Remove</button>}
              </div>
            </div>

            {/* Rich Text Editor — TipTap */}
            <div className="modal-field">
              <label>Content</label>
              <TipTapEditor
                content={editBlog.content}
                onChange={(html) => setEditBlog(p => ({ ...p, content: html }))}
                placeholder="Write your blog post here... Paste from Word/Google Docs supported!"
              />
            </div>

            {/* Excerpt */}
            <div className="modal-field"><label>Excerpt (SEO description)</label><textarea rows={2} placeholder="Short description shown on blog listing..." value={editBlog.excerpt} onChange={e=>setEditBlog(p=>({...p,excerpt:e.target.value}))} style={{resize:"vertical"}} /></div>

            {/* Category + Badge */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"14px"}}>
              <div className="modal-field">
                <label>Category</label>
                <select value={editBlog.category} onChange={e=>setEditBlog(p=>({...p,category:e.target.value}))}>
                  <option>Guides</option><option>Tips</option><option>News</option>
                </select>
              </div>
              <div className="modal-field"><label>Badge Text</label><input placeholder="e.g. Guide" value={editBlog.badgeText} onChange={e=>setEditBlog(p=>({...p,badgeText:e.target.value,badge:e.target.value.toLowerCase()}))} /></div>
            </div>

            <SeoPanel kind="blog" values={{ meta_title: editBlog.meta_title, meta_description: editBlog.meta_description, focus_keyword: editBlog.focus_keyword, canonical_url: editBlog.canonical_url, title: editBlog.title, slug: editBlog.slug, excerpt: editBlog.excerpt, content: editBlog.content }} onChange={(patch) => setEditBlog((p) => ({ ...p, ...patch }))} otherFocusKeywords={blogPosts.filter((p) => String(p.id) !== String(blogModal && blogModal !== "new" ? blogModal.id : "")).map((p) => String(p.focus_keyword || "")).filter(Boolean)} />

            {/* FAQ Section */}
            <div className="seo-section" style={{marginTop:8}}>
              <h5 style={{fontSize:"11px",letterSpacing:"2px",textTransform:"uppercase",color:"rgba(255,255,255,0.4)",marginBottom:"12px"}}>❓ FAQ Section (Schema Markup)</h5>
              {editBlog.faqs.map((faq,i)=>(
                <div key={i} style={{marginBottom:10,padding:"12px",background:"rgba(139,0,255,0.05)",border:"1px solid rgba(139,0,255,0.12)",borderRadius:8}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                    <span style={{fontSize:12,color:"rgba(255,255,255,0.4)"}}>FAQ #{i+1}</span>
                    <button type="button" style={{background:"none",border:"none",color:"rgba(255,100,100,0.6)",cursor:"pointer",fontSize:12}} onClick={()=>setEditBlog(p=>({...p,faqs:p.faqs.filter((_,j)=>j!==i)}))}>Remove</button>
                  </div>
                  <input className="modal-field" style={{width:"100%",background:"rgba(139,0,255,0.07)",border:"1px solid rgba(139,0,255,0.2)",borderRadius:8,padding:"8px 12px",color:"white",fontSize:13,marginBottom:6,outline:"none"}} placeholder="Question" value={faq.question} onChange={e=>setEditBlog(p=>({...p,faqs:p.faqs.map((f,j)=>j===i?{...f,question:e.target.value}:f)}))} />
                  <textarea style={{width:"100%",background:"rgba(139,0,255,0.07)",border:"1px solid rgba(139,0,255,0.2)",borderRadius:8,padding:"8px 12px",color:"white",fontSize:13,resize:"vertical",outline:"none",minHeight:60,fontFamily:"inherit"}} placeholder="Answer" value={faq.answer} onChange={e=>setEditBlog(p=>({...p,faqs:p.faqs.map((f,j)=>j===i?{...f,answer:e.target.value}:f)}))} />
                </div>
              ))}
              <button type="button" className="erp-btn" style={{background:"rgba(139,0,255,0.15)",border:"1px solid rgba(139,0,255,0.3)",color:"#5B21B6",padding:"7px 16px",borderRadius:8,cursor:"pointer",fontSize:13}} onClick={()=>setEditBlog(p=>({...p,faqs:[...p.faqs,{question:"",answer:""}]}))}>+ Add FAQ</button>
            </div>

            {/* Status + Featured toggles */}
            <div style={{marginTop:"16px",display:"grid",gridTemplateColumns:"1fr 1fr",gap:"10px"}}>
              <div className="toggle-row" style={{background:"rgba(139,0,255,0.05)",borderRadius:10,padding:"10px 14px"}}>
                <span className="toggle-label">Status: <strong>{editBlog.status==="published"?"Published":"Draft"}</strong></span>
                <div className="toggle-switch" onClick={()=>setEditBlog(p=>({...p,status:p.status==="published"?"draft":"published"}))}>
                  <div className={`toggle-track ${editBlog.status==="published"?"on":""}`}><div className="toggle-thumb"/></div>
                </div>
              </div>
              <div className="toggle-row" style={{background:"rgba(139,0,255,0.05)",borderRadius:10,padding:"10px 14px"}}>
                <span className="toggle-label">⭐ Featured Post</span>
                <div className="toggle-switch" onClick={()=>setEditBlog(p=>({...p,featured:!p.featured}))}>
                  <div className={`toggle-track ${editBlog.featured?"on":""}`}><div className="toggle-thumb"/></div>
                </div>
              </div>
            </div>

            <StickySaveBar dirty={blogDirty} saveLabel={editBlog.status==="published"?"Publish Post":"Save Draft"} onSave={() => { void saveBlog(); }} onCancel={requestCloseBlog} saveDisabled={!editBlog.title} viewHref={blogModal !== "new" && editBlog.status==="published" && editBlog.slug ? `${SITE_URL}/blog/${editBlog.slug}` : null} />
          </div>
        </div>
      )}

      <ConfirmDialog open={!!editorGuard} title={editorGuard?.kind==="restore-blog"?"Restore draft":"Unsaved changes"} message={editorGuard?.message||""} confirmLabel={editorGuard?.kind==="restore-blog"?"Restore":"Discard"} cancelLabel={editorGuard?.kind==="restore-blog"?"Discard":"Keep editing"} tone="danger" onCancel={()=>{ if(editorGuard?.kind==="restore-blog"){ const id=blogModal==="new"?"new":(blogModal as BlogPost).id; try{clearBlogDraft(window.localStorage,id);}catch{} } setEditorGuard(null); }} onConfirm={()=>{ const g=editorGuard; setEditorGuard(null); if(!g) return; if(g.kind==="discard-product"){ setProductModal(null); setProductSnap(null); } else if(g.kind==="discard-blog"){ const id=blogModal==="new"?"new":(blogModal as BlogPost)?.id; try{clearBlogDraft(window.localStorage, (id === "new" || typeof id === "number") ? id : "new");}catch{} setBlogModal(null); setBlogSnap(null); } else if(g.kind==="restore-blog" && g.draft?.form){ const d=g.draft; setEditBlog((p)=>({...p, ...(d.form as Partial<typeof defaultBlog>)})); setTimeout(()=>{ if(editorRef.current && d.form.content!=null) editorRef.current.innerHTML=String(d.form.content); },50); } }} />
      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}
      {adminDropOpen && <div style={{position:"fixed",inset:0,zIndex:199}} onClick={() => setAdminDropOpen(false)} />}

      <div className="admin-layout">
        {/* SIDEBAR */}
        <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
          <div className="sidebar-logo">
            <div className="sidebar-logo-text">{SITE_NAME_CAPS}</div>
            <div className="sidebar-label">Admin Panel</div>
          </div>
          <AdminSidebarNav
            tab={tab}
            adminRole={adminRole}
            badges={{ orders: pendingCount > 0 ? String(pendingCount) : null }}
            onCloseMobile={() => setSidebarOpen(false)}
            onSelectTab={(id) => {
              setTab(id as Tab);
              if (id === "coupons") void loadCoupons();
            }}
          />
          <div className="sidebar-footer" style={{padding:"12px 10px"}}>
            <div style={{fontSize:11,color:"rgba(255,255,255,0.3)",textAlign:"center",letterSpacing:"1px"}}>{SITE_NAME_CAPS} ADMIN</div>
          </div>
        </aside>

        {/* MAIN */}
        <main className="main-content">
          <div className="top-bar">
            <div style={{display:"flex",alignItems:"center"}}>
              <button className="sidebar-hamburger" onClick={() => setSidebarOpen(o => !o)} aria-label="Menu">
                <span/><span/><span/>
              </button>
              <h1 className="page-heading">
                {tab==="dashboard" && <>Dashboard <span>Overview</span></>}
                {tab==="orders" && <>Manage <span>Orders</span></>}
                {tab==="products" && <>Manage <span>Products</span></>}
                {tab==="categories" && <>Manage <span>Categories</span></>}
                {tab==="customers" && <>Customer <span>Data</span></>}
                {tab==="blog" && <>Manage <span>Blog</span></>}
                {tab==="media" && <>Media <span>Library</span></>}
                {tab==="menus" && <>Storefront <span>Menus</span></>}
                {tab==="seo-pages" && <>SEO: <span>Pages</span></>}
                {tab==="coupons" && <>Manage <span>Coupons</span></>}
                {tab==="builder" && <>Page <span>Builder</span></>}
                {tab==="faqadmin" && <>Manage <span>FAQs</span></>}
                {tab==="pages" && <>Content <span>Editor</span></>}
                {tab==="redirects" && <>Manage <span>Redirects</span></>}
                {tab==="settings" && <>Site <span>Settings</span></>}
                {tab==="staff" && <>Staff <span>Users</span></>}
                {tab==="tax" && <>Tax <span>Settings</span></>}
                {tab==="activity" && <>Activity <span>Log</span></>}
                {tab==="security" && <>My Account <span>Security</span></>}
              </h1>
            </div>
            <div className="top-right">
              <button type="button" className="admin-user-btn" data-admin-global-search-btn="1" aria-label="Search admin" aria-keyshortcuts="Control+K Meta+K" aria-haspopup="dialog" onClick={() => setSearchOpen(true)}>
                🔍 Search <span style={{fontSize:10,color:"#888888"}}>Ctrl+K</span>
              </button>
              <button className="admin-user-btn" onClick={() => setAdminDropOpen(o => !o)}>
                👤 {adminName} <span style={{fontSize:10,color:"#888888"}}>{adminDropOpen?"▲":"▼"}</span>
              </button>
              {adminDropOpen && (
                <div className="admin-dropdown" onMouseDown={(e)=>e.stopPropagation()} onClick={(e)=>e.stopPropagation()}>
                  <div className="admin-dropdown-header">
                    <div className="admin-dropdown-name">{adminName}</div>
                    <div className="admin-dropdown-role">{adminRole==="super_admin"?"Super Admin":adminRole==="manager"?"Manager":"Writer"}</div>
                  </div>
                  <button className="admin-dropdown-item danger" onClick={() => { setAdminDropOpen(false); handleLogout(); }}>
                    🚪 Logout
                  </button>
                </div>
              )}
            </div>
          </div>

          {adminBanner && (
            <AdminBanner message={adminBanner} tone="error" />
          )}

          {/* DASHBOARD */}
          {tab==="dashboard" && (
            <>
              {adminRole === "writer" ? (
              <div className="stats-grid">
                {[
                  // Writers cannot read the catalogue (server 403), so no count is shown.
                  { icon:"📦", label:"Products", value:"—", trend:"Catalogue" },
                  { icon:"📝", label:"Blog Posts", value:blogPosts.length, trend:"Content" },
                  { icon:"❓", label:"FAQs", value:faqs.length, trend:"Content" },
                ].map((s,i) => (
                  <div className="stat-card" key={i}>
                    <div className="stat-card-top">
                      <span className="stat-icon">{s.icon}</span>
                      <span className="stat-trend">{s.trend}</span>
                    </div>
                    <div className="stat-value">{s.value}</div>
                    <div className="stat-label">{s.label}</div>
                  </div>
                ))}
              </div>
              ) : (
                <DashboardCards
                  enabled={adminRole === "super_admin" || adminRole === "manager"}
                  onOpenOrder={(orderId) => { setTab("orders"); setDetailOrderId(orderId); }}
                  onNavigateTab={(next) => { if (next === "products" || next === "orders") setTab(next); }}
                />
              )}
              <CodInsightsPanel enabled={adminRole === "super_admin" || adminRole === "manager"} />

              {/* RECENT ORDERS (writers never fetch or see orders) */}
              {adminRole !== "writer" && (
              <div className="section-card">
                <div className="section-header">
                  <div className="section-title">Recent Orders</div>
                  <button className="add-btn" onClick={() => setTab("orders")}>View All →</button>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Order ID</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>
                    <tbody>
                      {recentOrders.length === 0 && (
                        <tr><td colSpan={6} data-recent-orders-empty="1" style={{textAlign:"center",color:"#999",padding:"24px"}}>No orders yet.</td></tr>
                      )}
                      {recentOrders.map(o => (
                        <tr key={o.id}>
                          <td style={{fontFamily:"monospace",color:"#5B21B6"}}>{o.id}</td>
                          <td>{o.customer}</td>
                          <td style={{maxWidth:"180px",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{o.items}</td>
                          <td style={{fontWeight:700}}>{o.total}</td>
                          <td><span className={statusClass(o.status)}>{o.status}</span></td>
                          <td><button className="action-btn btn-view" onClick={() => setDetailOrderId(o.id)}>View</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              )}
            </>
          )}

          {/* ORDERS */}
          {tab==="orders" && (
            <div className="section-card">
              <div className="section-header">
                <div className="section-title">All Orders ({ordersTotal})</div>
                <div className="section-actions">
                  <button type="button" className="action-btn btn-view" data-refresh="orders" disabled={ordersLoading} onClick={() => { void refreshOrderData(); }}>Refresh</button>
                </div>
              </div>
              <OrdersToolbar
                draft={ordersDraft}
                onDraftChange={setOrdersDraft}
                onApply={applyOrderFilters}
                onClear={clearOrderFilters}
                onExport={() => { void exportOrdersCsv(); }}
                exporting={ordersExporting}
                disabled={ordersLoading}
                pickupEnabled={siteContent.pickup_enabled === "1"}
              />
              {ordersError && (
                <div style={{padding:"12px 20px"}}>
                  <AdminBanner message={ordersError} tone="error" onRetry={() => { void loadOrders(); }} />
                </div>
              )}
              {ordersLoading && !ordersError && (
                <div data-orders-loading="1" style={{padding:"24px 20px",color:"#666",fontSize:13}}>Loading orders…</div>
              )}
              {!ordersError && ordersReady && (
                <Pagination
                  page={ordersPage}
                  totalPages={ordersTotalPages}
                  total={ordersTotal}
                  pageSize={ordersPageSize}
                  disabled={ordersLoading}
                  onPageChange={(p) => { void loadOrders(p); }}
                  onPageSizeChange={(s) => { void loadOrders(1, { pageSize: s }); }}
                />
              )}
              {!ordersError && ordersReady && (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Order ID</th><th>Customer</th><th>Items</th><th>Total</th><th>Date</th><th>Payment</th><th>Receipt</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {orders.length === 0 && (
                      <tr><td colSpan={9} data-orders-empty="1" style={{textAlign:"center",color:"#999",padding:"24px"}}>No orders found.</td></tr>
                    )}
                    {orders.map(o => (
                      <tr key={o.id} data-order-id={o.id}>
                        <td style={{fontFamily:"monospace",color:"#5B21B6",whiteSpace:"nowrap"}}>{o.id}</td>
                        <td style={{whiteSpace:"nowrap"}}>{o.customer}</td>
                        <td style={{maxWidth:"140px",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{o.items}</td>
                        <td style={{fontWeight:700,whiteSpace:"nowrap"}}>{o.total}</td>
                        <td style={{whiteSpace:"nowrap",color:"#888888",fontSize:"12px"}}>{o.date}</td>
                        <td>
                          {o.payment === "cod"
                            ? <span data-order-payment="cod" style={{fontSize:"11px",padding:"3px 9px",borderRadius:"10px",background:"rgba(0,200,100,0.1)",border:"1px solid rgba(0,200,100,0.3)",color:"#00c864",fontWeight:700}}>{paymentLabel(o.payment)}</span>
                            : <span data-order-payment={o.payment} style={{fontSize:"11px",padding:"3px 9px",borderRadius:"10px",background:"rgba(68,136,255,0.1)",border:"1px solid rgba(68,136,255,0.3)",color:"#6699ff",fontWeight:700}}>{paymentLabel(o.payment)}</span>
                          }
                        </td>
                        <td>
                          {o.receipt
                            ? <button className="action-btn btn-view" style={{fontSize:"11px",padding:"4px 10px"}} onClick={() => setDetailOrderId(o.id)}>View Receipt</button>
                            : <span style={{color:"#999999",fontSize:"11px"}}>No Receipt</span>
                          }
                        </td>
                        <td>
                          <span className={statusClass(o.status)} data-order-status={o.status}>{o.status}</span>
                          {o.status === "cancelled" ? (
                            <div
                              data-order-cancel-reason="1"
                              style={{fontSize:11,color:"#888",marginTop:4,maxWidth:160,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}
                              title={
                                o.cancel_reason && String(o.cancel_reason).trim()
                                  ? String(o.cancel_reason)
                                  : "No reason recorded"
                              }
                            >
                              {o.cancel_reason && String(o.cancel_reason).trim()
                                ? String(o.cancel_reason)
                                : "No reason recorded"}
                            </div>
                          ) : null}
                        </td>
                        <td style={{whiteSpace:"nowrap"}}>
                          <button className="action-btn btn-view" onClick={() => setDetailOrderId(o.id)}>View</button>
                          {o.status==="pending" && o.receipt && <button className="action-btn btn-verify" onClick={() => setDetailOrderId(o.id)}>Verify</button>}
                          {adminRole === "super_admin" && <button className="action-btn btn-delete" onClick={() => deleteOrder(o.id, o.total, o.status)}>Delete</button>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              )}
            </div>
          )}

          {/* CATEGORIES */}
          {tab==="categories" && (
            <div className="section-card">
              {categoriesError && (
                <div style={{padding:"0 0 12px"}}>
                  <AdminBanner message={categoriesError} tone="error" onRetry={() => { void loadCategories(); }} />
                </div>
              )}
              {categoryMsg && (
                <div style={{marginBottom:16,padding:"10px 16px",background:"rgba(22,163,74,0.1)",border:"1px solid rgba(22,163,74,0.3)",borderRadius:10,fontSize:13,color:"#16A34A"}}>
                  {categoryMsg}
                </div>
              )}
              <div className="section-header">
                <div className="section-title">Categories ({categories.length})</div>
                <div className="section-actions">
                  <button type="button" className="action-btn btn-view" data-refresh="categories" onClick={() => { void loadCategories(); }}>Refresh</button>
                  <button className="add-btn" onClick={() => {
                    setCategoryMsg("");
                    setEditCategory({ name:"", slug:"", description:"", image:"", active:1, sort_order:String((categories.length + 1) * 10) });
                    setCategoryModal("new");
                  }}>+ Add Category</button>
                </div>
              </div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Image</th><th>Name</th><th>Slug</th>{adminRole==="super_admin"&&<th>SEO</th>}<th>Sort</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {categories.length === 0 && (
                      <tr><td colSpan={adminRole==="super_admin"?7:6} style={{textAlign:"center",color:"#999",padding:"24px"}}>No categories yet. Click + Add Category.</td></tr>
                    )}
                    {categories.map(c => (
                      <tr key={c.id} data-category-id={String(c.id)}>
                        <td>{c.image ? <img src={c.image} alt="" style={{width:44,height:44,objectFit:"cover",borderRadius:6}} /> : "🗂️"}</td>
                        <td style={{fontWeight:600}}>{c.name}</td>
                        <td style={{fontSize:12,color:"#888"}}>{c.slug}</td>
                        {adminRole==="super_admin"&&<td><CategorySeoDot categoryId={c.id} name={c.name} slug={c.slug} description={c.description||""} /></td>}
                        <td>{c.sort_order}</td>
                        <td>
                          <button
                            type="button"
                            className={`status-badge ${Number(c.active) === 0 ? "status-pending" : "status-delivered"}`}
                            style={{cursor:"pointer"}}
                            onClick={() => toggleCategoryActive(c)}
                            title="Click to toggle active status"
                          >
                            {Number(c.active) === 0 ? "Inactive" : "Active"}
                          </button>
                        </td>
                        <td>
                          <button className="action-btn btn-edit" onClick={() => {
                            setCategoryMsg("");
                            setEditCategory({ name:c.name||"", slug:c.slug||"", description:c.description||"", image:c.image||"", active:Number(c.active) === 0 ? 0 : 1, sort_order:String(c.sort_order||0) });
                            setCategoryModal(c);
                          }}>Edit</button>
                          <button className="action-btn btn-delete" onClick={() => deleteCategory(c.id)}>Delete</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PRODUCTS */}
          {tab==="products" && (
            <div className="section-card">
              <div className="section-header">
                <div className="section-title">Products ({products.length})</div>
                <div className="section-actions">
                  <button type="button" className="action-btn btn-view" data-refresh="products" onClick={() => { void loadProducts(); }}>Refresh</button>
                  <button className="add-btn" onClick={openNewProduct}>+ Add Product</button>
                </div>
              </div>
              {productsError && (
                <div style={{padding:"12px 20px"}}>
                  <AdminBanner message={productsError} tone="error" onRetry={() => { void loadProducts(); }} />
                </div>
              )}
              {productsLoading && !productsReady && !productsError && (
                <div data-products-loading="1" style={{padding:"24px 20px",color:"#666",fontSize:13}}>Loading products…</div>
              )}
              {!productsError && productsReady && (
                <ProductListTable products={products} canBulkEdit={adminRole==="manager"||adminRole==="super_admin"} onEdit={openEditProduct} onDelete={(id)=>deleteProduct(id)} onBulkSave={async (payload)=>{ const res=await adminRequest("/api/admin-products",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}); return {ok:res.ok,error:res.errorMessage}; }} onBulkDone={loadProducts} />
              )}
            </div>
          )}

          {/* BLOG */}
          {tab==="blog" && (
            <div>
              {blogError && <AdminBanner message={blogError} tone="error" onRetry={() => { void loadBlog(); }} />}
              {blogMsg && <div style={{marginBottom:16,padding:"10px 16px",background:blogMsg.startsWith("✅")?"rgba(22,163,74,0.1)":"rgba(220,38,38,0.1)",border:`1px solid ${blogMsg.startsWith("✅")?"rgba(22,163,74,0.3)":"rgba(220,38,38,0.25)"}`,borderRadius:10,fontSize:13,color:blogMsg.startsWith("✅")?"#16A34A":"#DC2626"}}>{blogMsg}</div>}
            <div className="section-card">
              <div className="section-header">
                <div className="section-title">Blog Posts ({blogPosts.length})</div>
                <div className="section-actions">
                  <button type="button" className="action-btn btn-view" data-refresh="blog" onClick={() => { void loadBlog(); }}>Refresh</button>
                  <button className="add-btn" onClick={() => { setEditBlog(defaultBlog); setBlogSnap(snapshotForm(defaultBlog)); offerBlogRestore("new"); setTimeout(()=>{if(editorRef.current)editorRef.current.innerHTML="";},50); setBlogModal("new"); }}>+ Add Post</button>
                </div>
              </div>
              <BlogListTable posts={blogPosts} canBulkEdit={adminRole==="writer"||adminRole==="manager"||adminRole==="super_admin"} onEdit={(p)=>{ const faqsParsed = p.faqs ? (typeof p.faqs==="string" ? JSON.parse(String(p.faqs)) : p.faqs) : []; setEditBlog({title:String(p.title||""),slug:String(p.slug||""),excerpt:String(p.excerpt||""),content:String(p.content||""),category:String(p.category||"Guides"),emoji:String(p.emoji||"📝"),badge:String(p.badge||"guide"),badgeText:String(p.badgeText||"Guide"),featured_image:String(p.featured_image||""),meta_title:String(p.meta_title||""),meta_description:String(p.meta_description||""),focus_keyword:String(p.focus_keyword||""),status:(p.status==="draft"?"draft":"published"),featured:!!p.featured,canonical_url:String(p.canonical_url||""),faqs:Array.isArray(faqsParsed)?faqsParsed as Array<{question:string;answer:string}>:[]}); const blogNext={title:String(p.title||""),slug:String(p.slug||""),excerpt:String(p.excerpt||""),content:String(p.content||""),category:String(p.category||"Guides"),emoji:String(p.emoji||"📝"),badge:String(p.badge||"guide"),badgeText:String(p.badgeText||"Guide"),featured_image:String(p.featured_image||""),meta_title:String(p.meta_title||""),meta_description:String(p.meta_description||""),focus_keyword:String(p.focus_keyword||""),status:(p.status==="draft"?"draft":"published") as "published"|"draft",featured:!!p.featured,canonical_url:String(p.canonical_url||""),faqs:Array.isArray(faqsParsed)?faqsParsed as Array<{question:string;answer:string}>:[]}; setBlogSnap(snapshotForm(blogNext)); offerBlogRestore(Number(p.id)); setBlogModal(p as BlogPost); setTimeout(()=>{if(editorRef.current)editorRef.current.innerHTML=String(p.content||"");},80); }} onDelete={(id)=>deleteBlog(id)} onBulkSave={async (payload)=>{ const res=await adminRequest("/api/blog",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}); return {ok:res.ok,error:res.errorMessage}; }} onBulkDone={loadBlog} />
            </div>
            </div>
          )}

          {/* CUSTOMERS */}
          {tab==="customers" && (
            <div className="section-card">
              <div className="section-header">
                <div className="section-title">Customers ({customersTotal})</div>
              </div>
              {customersError && (
                <div style={{padding:"12px 20px"}}>
                  <AdminBanner message={customersError} tone="error" onRetry={() => { void loadCustomers(customersPage); }} />
                </div>
              )}
              {customersTotalPages > 1 && (
                <Pagination
                  page={customersPage}
                  totalPages={customersTotalPages}
                  total={customersTotal}
                  pageSize={CUSTOMERS_PAGE_SIZE}
                  pageSizes={[CUSTOMERS_PAGE_SIZE]}
                  itemLabel="customers"
                  onPageChange={(p) => { void loadCustomers(p); }}
                  onPageSizeChange={() => {}}
                />
              )}
              <div className="table-wrap">
                <table>
                  <thead><tr><th></th><th>Name</th><th>Email</th><th>Phone / WhatsApp</th><th>Orders</th><th>Total Spent</th><th>Joined</th><th>Blocked</th><th>Actions</th></tr></thead>
                  <tbody>
                    {customers.map((c,i) => (
                      <tr key={i}>
                        <td><div className="customer-avatar">{c.name[0]}</div></td>
                        <td style={{fontWeight:600}}>{c.name}</td>
                        <td style={{color:"rgba(255,255,255,0.5)",fontSize:"13px"}}>{c.email}</td>
                        <td style={{fontSize:"13px"}}>{c.phone}</td>
                        <td><span style={{fontWeight:700,color:"#5B21B6"}}>{c.orders}</span></td>
                        <td style={{fontWeight:700}}>{c.spent}</td>
                        <td style={{color:"rgba(255,255,255,0.4)",fontSize:"12px"}}>{c.joined}</td>
                        <td>{c.blocked ? <span className="status-badge status-cancelled">Blocked</span> : <span style={{color:"#aaa",fontSize:12}}>—</span>}</td>
                        <td>
                          <a href={`https://wa.me/${c.phone.replace(/\s+/g,"").replace("+","")}`} target="_blank" rel="noopener noreferrer">
                            <button className="action-btn btn-verify">WhatsApp</button>
                          </a>
                          {(adminRole==="super_admin" || adminRole==="manager") && (
                            <CustomerBlockButton
                              phone={c.phone}
                              email={c.email}
                              blocked={c.blocked}
                              onChanged={() => { void loadCustomers(customersPage); setBlacklistRefresh(n => n + 1); }}
                            />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(adminRole==="super_admin" || adminRole==="manager") && <BlacklistPanel refreshKey={blacklistRefresh} />}
            </div>
          )}

          {/* 🎟️ COUPONS */}
          {tab==="coupons" && (
            <div>
              {couponsError && <AdminBanner message={couponsError} tone="error" onRetry={() => { void loadCoupons(); }} />}
              {couponMsg && <div style={{marginBottom:16,padding:"10px 16px",background:couponMsg.startsWith("✅")?"rgba(0,200,100,0.1)":"rgba(255,68,68,0.1)",border:`1px solid ${couponMsg.startsWith("✅")?"rgba(0,200,100,0.3)":"rgba(255,68,68,0.25)"}`,borderRadius:10,fontSize:13,color:couponMsg.startsWith("✅")?"#00c864":"#ff6666"}}>{couponMsg}</div>}
              {/* Add Coupon Form */}
              <div className="section-card" style={{padding:20,marginBottom:20}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,gap:12,flexWrap:"wrap"}}>
                  <div className="section-title" style={{marginBottom:0}}>Add New Coupon</div>
                  <button type="button" className="action-btn btn-view" data-refresh="coupons" onClick={() => { void loadCoupons(); }}>Refresh</button>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(140px,1fr))",gap:10}}>
                  <div className="modal-field"><label>Code *</label><input placeholder="SAVE10" style={{width:"100%",textTransform:"uppercase"}} value={couponForm.code} onChange={e=>setCouponForm(f=>({...f,code:e.target.value.toUpperCase()}))} /></div>
                  <div className="modal-field"><label>Type</label><select style={{width:"100%"}} value={couponForm.type} onChange={e=>setCouponForm(f=>({...f,type:e.target.value}))}><option value="percentage">% Percentage</option><option value="fixed">Rs. Fixed</option></select></div>
                  <div className="modal-field"><label>Value</label><input type="number" placeholder="10" style={{width:"100%"}} value={couponForm.value} onChange={e=>setCouponForm(f=>({...f,value:e.target.value}))} /></div>
                  <div className="modal-field"><label>Min Order (Rs.)</label><input type="number" placeholder="0" style={{width:"100%"}} value={couponForm.minimum_order} onChange={e=>setCouponForm(f=>({...f,minimum_order:e.target.value}))} /></div>
                  <div className="modal-field"><label>Usage Limit</label><input type="number" placeholder="Unlimited" style={{width:"100%"}} value={couponForm.usage_limit} onChange={e=>setCouponForm(f=>({...f,usage_limit:e.target.value}))} /></div>
                  <div className="modal-field"><label>Expires</label><input type="date" style={{width:"100%"}} value={couponForm.expires_at} onChange={e=>setCouponForm(f=>({...f,expires_at:e.target.value}))} /></div>
                </div>
                <button className="btn-primary" style={{marginTop:8}} onClick={async()=>{
                  if(!couponForm.code||!couponForm.value){setCouponMsg("❌ Code and value required");return;}
                  setAdminBanner("");
                  const r=await adminRequest("/api/coupons",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(couponForm)});
                  if(r.ok){setCouponMsg("✅ Coupon created!");setCouponForm({code:"",type:"percentage",value:"",minimum_order:"0",usage_limit:"",expires_at:""});await loadCoupons();}
                  else {setCouponMsg(`❌ ${r.errorMessage||"Failed"}`);setAdminBanner(r.errorMessage||"Could not create coupon.");await loadCoupons();}
                  setTimeout(()=>setCouponMsg(""),3000);
                }}>+ Create Coupon</button>
              </div>
              {/* Coupons Table */}
              <div className="section-card">
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Code</th><th>Type</th><th>Value</th><th>Min Order</th><th>Used / Limit</th><th>Expires</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody>
                      {coupons.length===0&&<tr><td colSpan={8} style={{textAlign:"center",color:"rgba(255,255,255,0.25)",padding:24}}>No coupons yet</td></tr>}
                      {coupons.map((c:any)=>(
                        <tr key={c.id} data-coupon-id={String(c.id)}>
                          <td style={{fontFamily:"monospace",color:"#5B21B6",fontWeight:700}}>{c.code}</td>
                          <td><span className="status-badge status-pending" style={{fontSize:11}}>{c.type==="percentage"?`${c.value}%`:`${formatPrice(c.value)}`}</span></td>
                          <td style={{fontWeight:600}}>{c.type==="percentage"?`${c.value}%`:formatPrice(c.value)}</td>
                          <td>{c.minimum_order>0?formatPrice(c.minimum_order):"None"}</td>
                          <td data-coupon-used={String(c.used_count)}>{c.used_count}{c.usage_limit?`/${c.usage_limit}`:" / ∞"}</td>
                          <td style={{fontSize:12,color:"rgba(255,255,255,0.4)"}}>{c.expires_at?new Date(c.expires_at).toLocaleDateString("en-GB"):"Never"}</td>
                          <td>
                            <span className={`status-badge ${c.is_active?"status-confirmed":"status-pending"}`} style={{cursor:"pointer"}} onClick={async()=>{
                              setAdminBanner("");
                              const prev=coupons;
                              setCoupons(list=>list.map(x=>x.id===c.id?{...x,is_active:!c.is_active}:x));
                              const r=await adminRequest("/api/coupons",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({...c,is_active:!c.is_active})});
                              if(!r.ok){setCoupons(prev);setAdminBanner(r.errorMessage||"Could not update coupon.");}
                              await loadCoupons();
                            }}>
                              {c.is_active?"Active":"Inactive"}
                            </span>
                          </td>
                          <td><button className="action-btn btn-delete" onClick={async()=>{
                            if(!confirm("Delete?"))return;
                            setAdminBanner("");
                            const r=await adminRequest(`/api/coupons?id=${c.id}`,{method:"DELETE"});
                            if(!r.ok){setAdminBanner(r.errorMessage||"Could not delete coupon.");await loadCoupons();return;}
                            await loadCoupons();
                          }}>Delete</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 🎨 PAGE BUILDER */}
          {tab==="builder" && (
            <div>
              {sectionsError && <AdminBanner message={sectionsError} tone="error" onRetry={() => { void loadSections(builderPage); }} />}
              {sectionMsg && <div style={{marginBottom:14,padding:"10px 14px",background:sectionMsg.startsWith("✅")?"rgba(0,200,100,0.1)":"rgba(255,68,68,0.1)",borderRadius:10,fontSize:13,color:sectionMsg.startsWith("✅")?"#00c864":"#ff6666"}}>{sectionMsg}</div>}
              {/* Page selector */}
              <div style={{display:"flex",gap:10,marginBottom:20,flexWrap:"wrap",alignItems:"center"}}>
                {[["home","🏠 Home"],["about","ℹ️ About"]].map(([k,l])=>(
                  <button key={k} className={`action-btn ${builderPage===k?"btn-verify":"btn-view"}`} style={{padding:"10px 20px",fontSize:13}} onClick={()=>{
                    setBuilderPage(k);
                    void loadSections(k);
                  }}>{l}</button>
                ))}
                <button type="button" className="action-btn btn-view" data-refresh="sections" style={{padding:"10px 16px",fontSize:13,marginLeft:"auto"}} onClick={()=>{ void loadSections(builderPage); }}>🔄 Refresh</button>
              </div>
              {/* Sections list */}
              <div style={{display:"flex",flexDirection:"column",gap:12}}>
                {sections.filter(s=>s.page===builderPage).length===0 && (
                  <div style={{textAlign:"center",padding:"40px",background:"#F9F9F9",borderRadius:12,border:"1px solid #E5E5E5",color:"#888888"}}>
                    <div style={{fontSize:32,marginBottom:12}}>📋</div>
                    <div style={{fontWeight:600,marginBottom:6}}>No sections found for {builderPage} page</div>
                    <div style={{fontSize:13,marginBottom:16}}>Click Refresh or visit the live website first to auto-create sections.</div>
                    <button className="add-btn" onClick={()=>{ void loadSections(builderPage); }}>🔄 Load Sections</button>
                  </div>
                )}
                {sections.filter(s=>s.page===builderPage).sort((a,b)=>a.order-b.order).map((sec,i,arr)=>(
                  <div key={sec.key} className="section-card" style={{padding:"16px 20px",display:"flex",alignItems:"center",gap:14}} data-section-key={sec.key}>
                    {/* Reorder arrows */}
                    <div style={{display:"flex",flexDirection:"column",gap:2}}>
                      <button className="action-btn btn-view" style={{padding:"2px 6px",fontSize:10}} disabled={i===0} onClick={async()=>{
                        const prev=arr[i-1]; const newOrder=[{key:sec.key,section_order:prev.order},{key:prev.key,section_order:sec.order}];
                        const snapshot=sections;
                        setSections(s=>s.map(x=>x.key===sec.key?{...x,order:prev.order}:x.key===prev.key?{...x,order:sec.order}:x));
                        const r=await adminRequest("/api/sections?action=reorder",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({order:newOrder})});
                        if(!r.ok){setSections(snapshot);setAdminBanner(r.errorMessage||"Could not reorder sections.");}
                        await loadSections(builderPage);
                      }}>▲</button>
                      <button className="action-btn btn-view" style={{padding:"2px 6px",fontSize:10}} disabled={i===arr.length-1} onClick={async()=>{
                        const next=arr[i+1]; const newOrder=[{key:sec.key,section_order:next.order},{key:next.key,section_order:sec.order}];
                        const snapshot=sections;
                        setSections(s=>s.map(x=>x.key===sec.key?{...x,order:next.order}:x.key===next.key?{...x,order:sec.order}:x));
                        const r=await adminRequest("/api/sections?action=reorder",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({order:newOrder})});
                        if(!r.ok){setSections(snapshot);setAdminBanner(r.errorMessage||"Could not reorder sections.");}
                        await loadSections(builderPage);
                      }}>▼</button>
                    </div>
                    <div style={{flex:1}}>
                      <div style={{fontWeight:600,fontSize:14,marginBottom:3}}>{sec.label}</div>
                      <div style={{fontSize:11,color:"#888888"}}>{JSON.stringify(sec.data).slice(0,80)}...</div>
                    </div>
                    <div style={{display:"flex",gap:8,alignItems:"center"}}>
                      {/* Visibility toggle */}
                      <span style={{fontSize:11,background:sec.visible?"rgba(0,200,100,0.1)":"rgba(255,68,68,0.1)",border:`1px solid ${sec.visible?"rgba(0,200,100,0.3)":"rgba(255,68,68,0.25)"}`,color:sec.visible?"#00c864":"#ff6666",padding:"3px 10px",borderRadius:20,cursor:"pointer"}} onClick={async()=>{
                        const snapshot=sections;
                        setSections(s=>s.map(x=>x.key===sec.key?{...x,visible:!sec.visible}:x));
                        const r=await adminRequest("/api/sections?action=visibility",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:sec.key,is_visible:!sec.visible})});
                        if(!r.ok){setSections(snapshot);setAdminBanner(r.errorMessage||"Could not update visibility.");}
                        await loadSections(builderPage);
                      }}>{sec.visible?"👁 Visible":"🚫 Hidden"}</span>
                      {/* Edit button */}
                      <button className="action-btn btn-edit" onClick={()=>{ setSectionEditing(JSON.parse(JSON.stringify(sec.data))); setSectionModal(sec); setSectionMsg(""); }}>✏️ Edit</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section Edit Modal */}
          {sectionModal && (
            <div className="modal-overlay">
              <div className="modal" style={{maxWidth:600,width:"96vw"}} onClick={e=>e.stopPropagation()}>
                <div className="modal-title">Edit: {sectionModal.label}</div>

                {/* HERO */}
                {['hero','_hero'].some(k=>sectionModal.key.includes(k)) && (
                  <div>
                    {sectionModal.key === "home_hero" && (
                      <div style={{marginBottom:14,padding:"10px 12px",background:"#F5F3FF",border:"1px solid #DDD6FE",borderRadius:10,fontSize:12,color:"#4C1D95",lineHeight:1.5}}>
                        Main Hero title, subtitle, Shop/Learn buttons, features list aur stats ab <strong>Content Editor → Home</strong> se update karein. Yahan se sirf section visibility / advanced JSON fields.
                      </div>
                    )}
                    <div className="modal-field"><label>Title</label><input value={sectionEditing.title||""} onChange={e=>setSectionEditing((p:any)=>({...p,title:e.target.value}))} /></div>
                    <div className="modal-field"><label>Subtitle</label><textarea rows={2} value={sectionEditing.subtitle||""} onChange={e=>setSectionEditing((p:any)=>({...p,subtitle:e.target.value}))} /></div>
                    <div className="modal-field"><label>Primary Button Text</label><input value={sectionEditing.button_text||""} onChange={e=>setSectionEditing((p:any)=>({...p,button_text:e.target.value}))} /></div>
                    <div className="modal-field"><label>Primary Button Link</label><input value={sectionEditing.button_link||""} onChange={e=>setSectionEditing((p:any)=>({...p,button_link:e.target.value}))} /></div>
                    <div className="modal-field"><label>Secondary Button Text</label><input value={sectionEditing.secondary_button_text||""} onChange={e=>setSectionEditing((p:any)=>({...p,secondary_button_text:e.target.value}))} /></div>
                    <div className="modal-field"><label>Secondary Button Link</label><input value={sectionEditing.secondary_button_link||""} onChange={e=>setSectionEditing((p:any)=>({...p,secondary_button_link:e.target.value}))} /></div>
                    {/* Hero Image Upload */}
                    <div className="modal-field">
                      <label>Hero Visual Image</label>
                      <div style={{fontSize:11,color:"#888",marginBottom:8}}>📐 Recommended: <strong>800×600px</strong> (4:3 ratio) — JPG or PNG, max 5MB</div>
                      <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
                        {sectionEditing.hero_image && (
                          <img src={sectionEditing.hero_image} alt="Hero preview" style={{width:120,height:80,objectFit:"cover",borderRadius:8,border:"1px solid #E5E5E5"}} />
                        )}
                        <label style={{cursor:"pointer",background:"#F5F5F5",border:"1px solid #E5E5E5",padding:"8px 16px",borderRadius:8,fontSize:13,color:"#5B21B6",fontWeight:600,display:"inline-block"}}>
                          {heroImgUploading?"⏳ Uploading...":"📷 Upload Image"}
                          <input type="file" accept="image/*" style={{display:"none"}} disabled={heroImgUploading} onChange={async(e)=>{
                            const file=e.target.files?.[0]; if(!file) return;
                            setHeroImgUploading(true);
                            try {
                              const base64=await new Promise<string>((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result as string); r.onerror=rej; r.readAsDataURL(file); });
                              const data=await fetch("/api/upload",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({file:base64,name:file.name})}).then(r=>r.json());
                              if(data.path) setSectionEditing((p:any)=>({...p,hero_image:data.path}));
                            } catch {}
                            setHeroImgUploading(false);
                          }} />
                        </label>
                        {sectionEditing.hero_image && <button type="button" style={{background:"none",border:"none",color:"#DC2626",cursor:"pointer",fontSize:12}} onClick={()=>setSectionEditing((p:any)=>({...p,hero_image:""}))}>✕ Remove</button>}
                      </div>
                    </div>
                  </div>
                )}

                {/* FEATURES/VALUES/ITEMS */}
                {(['features','values','testimonials'].some(k=>sectionModal.key.includes(k))) && (
                  <div>
                    <div className="modal-field"><label>Section Title</label><input value={sectionEditing.title||""} onChange={e=>setSectionEditing((p:any)=>({...p,title:e.target.value}))} /></div>
                    <div style={{marginBottom:12}}>
                      <div style={{fontWeight:600,fontSize:12,letterSpacing:"1px",textTransform:"uppercase",color:"#666",marginBottom:8}}>Items</div>
                      {(sectionEditing.items||[]).map((item:any,i:number)=>(
                        <div key={i} style={{marginBottom:10,padding:12,background:"#F9F9F9",borderRadius:8,border:"1px solid #E5E5E5"}}>
                          <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
                            <span style={{fontSize:12,color:"#888"}}>Item #{i+1}</span>
                            <button style={{background:"none",border:"none",color:"#DC2626",cursor:"pointer",fontSize:12}} onClick={()=>setSectionEditing((p:any)=>({...p,items:p.items.filter((_:any,j:number)=>j!==i)}))}>Remove</button>
                          </div>
                          {sectionModal.key.includes('testimonial') ? (
                            <>
                              <div className="modal-field" style={{marginBottom:6}}><label>Name</label><input value={item.name||""} onChange={e=>setSectionEditing((p:any)=>({...p,items:p.items.map((x:any,j:number)=>j===i?{...x,name:e.target.value}:x)}))} /></div>
                              <div className="modal-field" style={{marginBottom:6}}><label>Rating (1-5)</label><input type="number" min={1} max={5} value={item.rating||5} onChange={e=>setSectionEditing((p:any)=>({...p,items:p.items.map((x:any,j:number)=>j===i?{...x,rating:Number(e.target.value)}:x)}))} /></div>
                              <div className="modal-field" style={{marginBottom:0}}><label>Review Text</label><textarea rows={2} value={item.text||""} onChange={e=>setSectionEditing((p:any)=>({...p,items:p.items.map((x:any,j:number)=>j===i?{...x,text:e.target.value}:x)}))} /></div>
                            </>
                          ) : (
                            <>
                              <div className="modal-field" style={{marginBottom:6}}><label>Icon (emoji)</label><input value={item.icon||""} onChange={e=>setSectionEditing((p:any)=>({...p,items:p.items.map((x:any,j:number)=>j===i?{...x,icon:e.target.value}:x)}))} /></div>
                              <div className="modal-field" style={{marginBottom:6}}><label>Title</label><input value={item.title||""} onChange={e=>setSectionEditing((p:any)=>({...p,items:p.items.map((x:any,j:number)=>j===i?{...x,title:e.target.value}:x)}))} /></div>
                              <div className="modal-field" style={{marginBottom:0}}><label>Description</label><textarea rows={2} value={item.description||""} onChange={e=>setSectionEditing((p:any)=>({...p,items:p.items.map((x:any,j:number)=>j===i?{...x,description:e.target.value}:x)}))} /></div>
                            </>
                          )}
                        </div>
                      ))}
                      <button className="action-btn btn-view" onClick={()=>setSectionEditing((p:any)=>({...p,items:[...(p.items||[]),sectionModal.key.includes('testimonial')?{name:"",rating:5,text:""}:{icon:"⭐",title:"",description:""}]}))} >+ Add Item</button>
                    </div>
                  </div>
                )}

                {/* NEWSLETTER/MISSION */}
                {(['newsletter','mission','featured_products'].some(k=>sectionModal.key.includes(k))) && (
                  <div>
                    <div className="modal-field"><label>Title</label><input value={sectionEditing.title||""} onChange={e=>setSectionEditing((p:any)=>({...p,title:e.target.value}))} /></div>
                    {sectionEditing.subtitle!==undefined&&<div className="modal-field"><label>Subtitle</label><textarea rows={2} value={sectionEditing.subtitle||""} onChange={e=>setSectionEditing((p:any)=>({...p,subtitle:e.target.value}))} /></div>}
                    {sectionEditing.text!==undefined&&<div className="modal-field"><label>Text</label><textarea rows={3} value={sectionEditing.text||""} onChange={e=>setSectionEditing((p:any)=>({...p,text:e.target.value}))} /></div>}
                    {sectionEditing.button_text!==undefined&&<div className="modal-field"><label>Button Text</label><input value={sectionEditing.button_text||""} onChange={e=>setSectionEditing((p:any)=>({...p,button_text:e.target.value}))} /></div>}
                    {sectionEditing.show_count!==undefined&&<div className="modal-field"><label>Show Count</label><select value={sectionEditing.show_count||6} onChange={e=>setSectionEditing((p:any)=>({...p,show_count:Number(e.target.value)}))}><option value={3}>3</option><option value={6}>6</option><option value={9}>9</option></select></div>}
                  </div>
                )}

                <div className="modal-actions">
                  <button className="modal-cancel" onClick={()=>setSectionModal(null)}>Cancel</button>
                  <button className="modal-save" onClick={async()=>{
                    setAdminBanner("");
                    const res=await adminRequest("/api/sections",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:sectionModal.key,value:sectionEditing})});
                    if(res.ok){setSectionMsg("✅ Section saved!");setSectionModal(null);await loadSections(builderPage);}
                    else {setSectionMsg(`❌ ${res.errorMessage||"Failed"}`);setAdminBanner(res.errorMessage||"Could not save section.");await loadSections(builderPage);}
                    setTimeout(()=>setSectionMsg(""),3000);
                  }}>💾 Save Section</button>
                </div>
              </div>
            </div>
          )}

          {/* ❓ FAQ ADMIN */}
          {tab==="faqadmin" && (
            <div>
              {faqsError && <AdminBanner message={faqsError} tone="error" onRetry={() => { void loadFaqs(); }} />}
              {faqMsg && <div style={{marginBottom:14,padding:"10px 14px",background:faqMsg.startsWith("✅")?"rgba(0,200,100,0.1)":"rgba(255,68,68,0.1)",borderRadius:10,fontSize:13,color:faqMsg.startsWith("✅")?"#00c864":"#ff6666"}}>{faqMsg}</div>}
              <div style={{marginBottom:16,display:"flex",justifyContent:"flex-end",gap:10}}>
                <button type="button" className="action-btn btn-view" data-refresh="faqs" onClick={() => { void loadFaqs(); }}>Refresh</button>
                <button className="add-btn" onClick={()=>{setEditFaq({question:"",answer:"",category:"General"});setFaqModal("new");}}>+ Add FAQ</button>
              </div>
              {/* Group by category */}
              {Array.from(new Set(faqs.map((f:FAQ)=>f.category))).map(cat=>(
                <div key={cat} className="section-card" style={{marginBottom:16,overflow:"hidden"}}>
                  <div className="section-header"><div className="section-title">{cat}</div></div>
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Question</th><th>Visible</th><th>Actions</th></tr></thead>
                      <tbody>
                        {faqs.filter((f:FAQ)=>f.category===cat).map((f:FAQ)=>(
                          <tr key={f.id} data-faq-id={String(f.id)}>
                            <td style={{maxWidth:320,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{f.question}</td>
                            <td><span style={{fontSize:11,background:f.is_visible?"rgba(0,200,100,0.1)":"rgba(255,68,68,0.1)",border:`1px solid ${f.is_visible?"rgba(0,200,100,0.3)":"rgba(255,68,68,0.25)"}`,color:f.is_visible?"#00c864":"#ff6666",padding:"3px 10px",borderRadius:20,cursor:"pointer"}} onClick={async()=>{
                              const snapshot=faqs;
                              setFaqs(prev=>prev.map((x:FAQ)=>x.id===f.id?{...x,is_visible:f.is_visible?0:1}:x));
                              const r=await adminRequest("/api/faqs",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({...f,is_visible:f.is_visible?0:1})});
                              if(!r.ok){setFaqs(snapshot);setAdminBanner(r.errorMessage||"Could not update FAQ.");}
                              await loadFaqs();
                            }}>{f.is_visible?"Visible":"Hidden"}</span></td>
                            <td>
                              <button className="action-btn btn-edit" style={{marginRight:6}} onClick={()=>{setEditFaq({question:f.question,answer:f.answer,category:f.category});setFaqModal(f);}}>Edit</button>
                              <button className="action-btn btn-delete" onClick={async()=>{
                                if(!confirm("Delete this FAQ?"))return;
                                setAdminBanner("");
                                const r=await adminRequest(`/api/faqs?id=${f.id}`,{method:"DELETE"});
                                if(!r.ok){setAdminBanner(r.errorMessage||"Could not delete FAQ.");await loadFaqs();return;}
                                await loadFaqs();
                              }}>Delete</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* FAQ Modal */}
          {faqModal && (
            <div className="modal-overlay">
              <div className="modal" onClick={e=>e.stopPropagation()}>
                <div className="modal-title">{faqModal==="new"?"Add New FAQ":"Edit FAQ"}</div>
                <div className="modal-field"><label>Category</label><select value={editFaq.category} onChange={e=>setEditFaq(f=>({...f,category:e.target.value}))}><option>Orders & Payment</option><option>Delivery & Shipping</option><option>Products & Setup</option><option>Returns & Refunds</option><option>General</option></select></div>
                <div className="modal-field"><label>Question *</label><textarea rows={2} value={editFaq.question} onChange={e=>setEditFaq(f=>({...f,question:e.target.value}))} placeholder="Enter question..." /></div>
                <div className="modal-field"><label>Answer *</label><textarea rows={4} value={editFaq.answer} onChange={e=>setEditFaq(f=>({...f,answer:e.target.value}))} placeholder="Enter answer..." /></div>
                <div className="modal-actions">
                  <button className="modal-cancel" onClick={()=>setFaqModal(null)}>Cancel</button>
                  <button className="modal-save" onClick={async()=>{
                    if(!editFaq.question||!editFaq.answer){setFaqMsg("❌ Question and answer required");return;}
                    setAdminBanner("");
                    const isNew=faqModal==="new";
                    const res=await adminRequest("/api/faqs",{
                      method:isNew?"POST":"PUT",
                      headers:{"Content-Type":"application/json"},
                      body:JSON.stringify(isNew?editFaq:{...(faqModal as FAQ),...editFaq}),
                    });
                    if(res.ok){setFaqMsg(isNew?"✅ FAQ added":"✅ FAQ updated");setFaqModal(null);await loadFaqs();}
                    else {setFaqMsg(`❌ ${res.errorMessage||"Failed"}`);setAdminBanner(res.errorMessage||"Could not save FAQ.");await loadFaqs();}
                    setTimeout(()=>setFaqMsg(""),3000);
                  }}>Save FAQ</button>
                </div>
              </div>
            </div>
          )}

          {/* 🧾 TAX (super_admin only; /api/admin-tax enforces this server-side too) */}
          {tab==="tax" && adminRole==="super_admin" && <TaxSettingsPanel />}

          {/* 📋 ACTIVITY LOG (super_admin / audit:view; API enforces too) */}
          {tab==="media" && (adminRole==="super_admin"||adminRole==="manager"||adminRole==="writer") && <MediaLibrary isSuperAdmin={adminRole==="super_admin"} />}
          {tab==="menus" && adminRole==="super_admin" && <MenuEditor />}
          {tab==="seo-pages" && adminRole==="super_admin" && <SeoPagesEditor />}
          {tab==="activity" && adminRole==="super_admin" && <ActivityLogPanel />}

          {/* 🔒 MY ACCOUNT SECURITY (all signed-in roles; APIs enforce) */}
          {tab==="security" && (
            <AccountSecurityPanel
              onLoggedOut={() => {
                setLoggedIn(false);
                setAdminRole("super_admin");
              }}
            />
          )}

          {/* 👤 STAFF USERS */}
          {tab==="staff" && adminRole==="super_admin" && (
            <div>
              {staffError && <AdminBanner message={staffError} tone="error" onRetry={() => { void loadStaff(); }} />}
              {staffMsg && <div style={{marginBottom:14,padding:"10px 14px",background:staffMsg.startsWith("✅")?"rgba(0,200,100,0.1)":"rgba(255,68,68,0.1)",borderRadius:10,fontSize:13,color:staffMsg.startsWith("✅")?"#00c864":"#ff6666"}}>{staffMsg}</div>}
              <div style={{marginBottom:16,display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}>
                <div>
                  <div style={{fontSize:12,color:"#888",marginBottom:4}}>Role permissions: <strong>super_admin</strong> = full access · <strong>manager</strong> = products + blogs · <strong>writer</strong> = blogs only</div>
                </div>
                <div style={{display:"flex",gap:10}}>
                  <button type="button" className="action-btn btn-view" data-refresh="staff" onClick={() => { void loadStaff(); }}>Refresh</button>
                  <button className="add-btn" onClick={()=>{ setStaffForm({name:"",email:"",password:"",role:"writer"}); setStaffModal("new"); setStaffMsg(""); }}>+ Add Staff</button>
                </div>
              </div>
              <div className="section-card">
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>#</th><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
                    <tbody>
                      {staffUsers.length===0&&<tr><td colSpan={7} style={{textAlign:"center",color:"#888",padding:24}}>No staff users yet. Add staff to delegate access.</td></tr>}
                      {staffUsers.map((s:any)=>(
                        <tr key={s.id} data-staff-id={String(s.id)}>
                          <td style={{color:"#888",fontSize:12}}>#{s.id}</td>
                          <td style={{fontWeight:600}}>{s.name}</td>
                          <td style={{fontSize:12,color:"#888"}}>{s.email}</td>
                          <td><span className={`status-badge ${s.role==="super_admin"?"status-confirmed":s.role==="manager"?"status-dispatched":"status-pending"}`}>{s.role}</span></td>
                          <td><span className={`status-badge ${s.active?"status-delivered":"status-pending"}`}>{s.active?"Active":"Inactive"}</span></td>
                          <td style={{fontSize:12,color:"#888"}}>{s.created_at ? new Date(s.created_at).toLocaleDateString("en-GB") : "—"}</td>
                          <td style={{whiteSpace:"nowrap"}}>
                            <button className="action-btn btn-edit" style={{marginRight:6}} onClick={()=>{ setStaffForm({name:s.name,email:s.email,password:"",role:s.role}); setStaffModal(s); setStaffMsg(""); }}>Edit</button>
                            <button className="action-btn btn-delete" onClick={()=>deleteStaff(s.id)}>Delete</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              {staffModal && (
                <div className="modal-overlay">
                  <div className="modal" onMouseDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
                    <div className="modal-title">{staffModal==="new"?"Add Staff User":"Edit Staff User"}</div>
                    {staffMsg&&<div style={{marginBottom:10,color:staffMsg.startsWith("✅")?"#00c864":"#ff6666",fontSize:13}}>{staffMsg}</div>}
                    <div className="modal-field"><label>Full Name *</label><input value={staffForm.name} onChange={e=>setStaffForm(f=>({...f,name:e.target.value}))} placeholder="Jane Smith" /></div>
                    <div className="modal-field"><label>Email *</label><input type="email" value={staffForm.email} onChange={e=>setStaffForm(f=>({...f,email:e.target.value}))} placeholder="jane@example.com" /></div>
                    <div className="modal-field"><label>{staffModal==="new"?"Password *":"New Password (leave blank to keep)"}</label><input type="password" value={staffForm.password} onChange={e=>setStaffForm(f=>({...f,password:e.target.value}))} placeholder="Password" /></div>
                    <div className="modal-field">
                      <label>Role *</label>
                      <select value={staffForm.role} onChange={e=>setStaffForm(f=>({...f,role:e.target.value}))} style={{width:"100%",padding:"10px 12px",border:"1px solid #E5E5E5",borderRadius:8,fontSize:14,background:"#fff",color:"#111"}}>
                        <option value="writer">Writer — Blog access only</option>
                        <option value="manager">Manager — Products + Blogs</option>
                        <option value="super_admin">Super Admin — Full access</option>
                      </select>
                    </div>
                    <div style={{fontSize:12,color:"#888",padding:"8px 0",lineHeight:1.6}}>
                      🔒 <strong>writer</strong>: view/add/edit blogs only<br/>
                      📦 <strong>manager</strong>: products, blogs, orders, customers<br/>
                      ⚙️ <strong>super_admin</strong>: everything including staff and settings
                    </div>
                    <div className="modal-actions">
                      <button className="modal-cancel" onClick={()=>setStaffModal(null)}>Cancel</button>
                      <button className="modal-save" onClick={saveStaff}>{staffModal==="new"?"Add Staff":"Save Changes"}</button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab==="settings" && adminRole==="super_admin" && <OrderProtectionSettingsPanel />}
          {tab==="settings" && adminRole==="super_admin" && <CustomerEmailSettingsPanel />}
          {tab==="settings" && adminRole==="super_admin" && <OrderToolsSettingsPanel />}
          {tab==="settings" && adminRole==="super_admin" && <ThemeSettingsPanel />}
          {tab==="settings" && adminRole==="super_admin" && (
            <ShippingSettingsPanel onFlagChange={(on) => setSiteContent(s => ({ ...s, shipping_enabled: on ? "1" : "0" }))} />
          )}

          {/* ⚙️ SITE SETTINGS */}
          {tab==="settings" && (
            <div className="section-card" style={{padding:28}}>
              <div className="section-header" style={{marginBottom:24}}>
                <div className="section-title">Site Settings</div>
                {contentMsg && <span style={{fontSize:13,color:(contentMsg==="Saved"||contentMsg.startsWith("✅"))?"#00c864":"#ff6666"}}>{contentMsg}</span>}
              </div>

              <div style={{maxWidth:600}}>
                <div className="modal-field"><label>Website Title</label><input className="modal-field" style={{width:"100%"}} value={siteContent.site_title||""} onChange={e=>setSiteContent(s=>({...s,site_title:e.target.value}))} placeholder="S&Y" /></div>
                <div className="modal-field"><label>Website Tagline</label><input className="modal-field" style={{width:"100%"}} value={siteContent.site_tagline||""} onChange={e=>setSiteContent(s=>({...s,site_tagline:e.target.value}))} placeholder="Quality products, delivered across Pakistan" /></div>
                <div className="modal-field"><label>Default Meta Description</label><textarea rows={3} style={{width:"100%",resize:"vertical"}} value={siteContent.site_meta_description||""} onChange={e=>setSiteContent(s=>({...s,site_meta_description:e.target.value}))} /></div>
                <div className="modal-field"><label>SEO Keywords</label><input style={{width:"100%"}} value={siteContent.site_keywords||""} onChange={e=>setSiteContent(s=>({...s,site_keywords:e.target.value}))} /></div>
                <div className="modal-field"><label>WhatsApp Button Title (tooltip)</label><input style={{width:"100%"}} value={siteContent.whatsapp_btn_title||""} onChange={e=>setSiteContent(s=>({...s,whatsapp_btn_title:e.target.value}))} placeholder="Chat on WhatsApp" /></div>
                <div className="modal-field"><label>Instagram URL</label><input style={{width:"100%"}} value={siteContent.social_instagram||""} onChange={e=>setSiteContent(s=>({...s,social_instagram:e.target.value}))} placeholder="https://instagram.com/..." /></div>
                <div className="modal-field"><label>Facebook URL</label><input style={{width:"100%"}} value={siteContent.social_facebook||""} onChange={e=>setSiteContent(s=>({...s,social_facebook:e.target.value}))} placeholder="https://facebook.com/..." /></div>
                <div className="modal-field"><label>TikTok URL</label><input style={{width:"100%"}} value={siteContent.social_tiktok||""} onChange={e=>setSiteContent(s=>({...s,social_tiktok:e.target.value}))} placeholder="https://tiktok.com/..." /></div>

                <div className="modal-field">
                  <label>Site Logo</label>
                  <div style={{fontSize:11,color:"#888888",marginBottom:8}}>
                    Recommended: <strong>360×80px</strong>, PNG transparent
                  </div>
                  <div style={{display:"flex",alignItems:"center",gap:16,flexWrap:"wrap",marginTop:4}}>
                    {siteContent.site_logo_url && (
                      <img
                        src={siteContent.site_logo_url}
                        alt="Site logo"
                        style={{height:40,width:"auto",maxWidth:200,objectFit:"contain",border:"1px solid #E5E5E5",borderRadius:6,padding:6,background:"#fff"}}
                      />
                    )}
                    <label style={{cursor:"pointer",background:"#F5F5F5",border:"1px solid #E5E5E5",padding:"8px 16px",borderRadius:8,fontSize:13,color:"#5B21B6",fontWeight:600}}>
                      {logoUploading ? "Uploading..." : "Upload Logo"}
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" style={{display:"none"}} onChange={e=>e.target.files?.[0]&&uploadLogoAdmin(e.target.files[0])} disabled={logoUploading} />
                    </label>
                    {siteContent.site_logo_url && (
                      <button
                        type="button"
                        style={{background:"none",border:"none",color:"#DC2626",cursor:"pointer",fontSize:12}}
                        onClick={()=>{ setSiteContent(s=>({...s,site_logo_url:""})); saveContent(["site_logo_url"]); }}
                      >
                        ✕ Remove
                      </button>
                    )}
                  </div>
                </div>

                <div className="modal-field">
                  <label>Favicon</label>
                  <div style={{fontSize:11,color:"#888888",marginBottom:8}}>
                    Recommended: <strong>180×180 or 512×512 PNG</strong> (works on mobile + desktop)
                  </div>
                  <div style={{display:"flex",alignItems:"center",gap:16,flexWrap:"wrap",marginTop:4}}>
                    {siteContent.favicon_url ? (
                      <img
                        key={siteContent.favicon_url}
                        src={siteContent.favicon_url}
                        alt="favicon preview"
                        style={{width:48,height:48,borderRadius:8,border:"1px solid #E5E5E5",objectFit:"contain",background:"#fff",padding:4}}
                      />
                    ) : (
                      <div style={{width:48,height:48,borderRadius:8,border:"1px dashed #CCC",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,color:"#AAA"}}>None</div>
                    )}
                    <label style={{cursor:"pointer",background:"#F5F5F5",border:"1px solid #E5E5E5",padding:"8px 16px",borderRadius:8,fontSize:13,color:"#5B21B6",fontWeight:600}}>
                      {faviconUploading ? "Uploading..." : "Upload Favicon (.ico/.png/.svg)"}
                      <input
                        type="file"
                        accept=".ico,.png,.jpg,.svg,image/png,image/jpeg,image/svg+xml"
                        style={{display:"none"}}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) uploadFaviconAdmin(f);
                          e.target.value = "";
                        }}
                        disabled={faviconUploading}
                      />
                    </label>
                    {siteContent.favicon_url && (
                      <button
                        type="button"
                        style={{background:"none",border:"none",color:"#DC2626",cursor:"pointer",fontSize:12}}
                        onClick={() => {
                          setSiteContent((s) => ({ ...s, favicon_url: "" }));
                          saveContent(["favicon_url"]);
                        }}
                      >
                        ✕ Remove
                      </button>
                    )}
                  </div>
                  {siteContent.favicon_url && (
                    <div style={{fontSize:11,color:"#888",marginTop:8,wordBreak:"break-all"}}>{siteContent.favicon_url}</div>
                  )}
                </div>

                <div className="modal-field" style={{marginTop:8}}>
                  <label>Default Share Image (OG Image)</label>
                  <div style={{fontSize:11,color:"#888888",marginBottom:8}}>
                    📐 Recommended: <strong>1200×630px</strong> — shown when sharing homepage on WhatsApp/Facebook
                  </div>
                  <div style={{display:"flex",alignItems:"center",gap:16,flexWrap:"wrap"}}>
                    {siteContent.og_default_image ? (
                      <img
                        key={siteContent.og_default_image}
                        src={siteContent.og_default_image}
                        alt="OG preview"
                        style={{width:200,height:105,borderRadius:8,border:"1px solid #E5E5E5",objectFit:"cover",background:"#fff"}}
                      />
                    ) : (
                      <div style={{width:200,height:105,borderRadius:8,border:"1px dashed #CCC",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,color:"#AAA",background:"#FAFAFA"}}>
                        No OG image
                      </div>
                    )}
                    <label style={{cursor:"pointer",background:"#F5F5F5",border:"1px solid #E5E5E5",padding:"8px 16px",borderRadius:8,fontSize:13,color:"#5B21B6",fontWeight:600}}>
                      {ogImgUploading ? "⏳ Uploading..." : "📷 UPLOAD OG IMAGE"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/*"
                        style={{display:"none"}}
                        disabled={ogImgUploading}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) uploadOgImageAdmin(file);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {siteContent.og_default_image && (
                      <button
                        type="button"
                        style={{background:"none",border:"none",color:"#DC2626",cursor:"pointer",fontSize:12}}
                        onClick={() => {
                          setSiteContent((s) => ({ ...s, og_default_image: "" }));
                          saveContent(["og_default_image"]);
                        }}
                      >
                        ✕ Remove
                      </button>
                    )}
                  </div>
                  {siteContent.og_default_image && (
                    <div style={{fontSize:11,color:"#888",marginTop:8,wordBreak:"break-all"}}>{siteContent.og_default_image}</div>
                  )}
                </div>

                <div className="modal-field" style={{marginTop:8}}>
                  <label>WhatsApp Button Icon (PNG)</label>
                  <div style={{fontSize:11,color:"#888888",marginBottom:8}}>
                    Recommended: <strong>512×512px PNG</strong>
                  </div>
                  <div style={{display:"flex",alignItems:"center",gap:16,flexWrap:"wrap"}}>
                    {siteContent.whatsapp_icon_url ? (
                      <img
                        key={siteContent.whatsapp_icon_url}
                        src={siteContent.whatsapp_icon_url}
                        alt="WhatsApp icon"
                        style={{width:60,height:60,borderRadius:"50%",border:"1px solid #E5E5E5",objectFit:"cover",background:"#fff"}}
                      />
                    ) : (
                      <div style={{width:60,height:60,borderRadius:"50%",border:"1px dashed #CCC",display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,color:"#AAA",background:"#FAFAFA"}}>
                        None
                      </div>
                    )}
                    <label style={{cursor:"pointer",background:"#F5F5F5",border:"1px solid #E5E5E5",padding:"8px 16px",borderRadius:8,fontSize:13,color:"#5B21B6",fontWeight:600}}>
                      {waIconUploading ? "Uploading..." : "UPLOAD ICON"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        style={{display:"none"}}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) uploadWhatsAppIconAdmin(f);
                          e.target.value = "";
                        }}
                        disabled={waIconUploading}
                      />
                    </label>
                    {siteContent.whatsapp_icon_url && (
                      <button
                        type="button"
                        style={{background:"none",border:"none",color:"#DC2626",cursor:"pointer",fontSize:12}}
                        onClick={() => {
                          setSiteContent((s) => ({ ...s, whatsapp_icon_url: "" }));
                          saveContent(["whatsapp_icon_url"]);
                        }}
                      >
                        ✕ Remove
                      </button>
                    )}
                  </div>
                  {siteContent.whatsapp_icon_url && (
                    <div style={{fontSize:11,color:"#888",marginTop:8,wordBreak:"break-all"}}>{siteContent.whatsapp_icon_url}</div>
                  )}
                </div>

                <div className="modal-field" style={{marginTop:24,paddingTop:20,borderTop:"1px solid #E5E5E5"}}>
                  <label style={{fontSize:15,fontWeight:700,marginBottom:6,display:"block"}}>🖼️ Hero Slider Images</label>
                  <div style={{fontSize:11,color:"#888888",marginBottom:16}}>
                    Recommended: <strong>1920×1080px</strong> — homepage background slides (auto-rotate every 3s)
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
                    {[1, 2, 3, 4].map((n) => {
                      const key = `hero_slide_${n}`;
                      const url = siteContent[key] || "";
                      return (
                        <div key={key} style={{border:"1px solid #E5E5E5",borderRadius:10,padding:14,background:"#FAFAFA"}}>
                          <div style={{fontSize:13,fontWeight:600,color:"#111",marginBottom:10}}>Slide {n}</div>
                          {url ? (
                            <img
                              src={url}
                              alt={`Hero slide ${n}`}
                              style={{width:"100%",height:90,objectFit:"cover",borderRadius:8,border:"1px solid #E5E5E5",marginBottom:10,display:"block"}}
                            />
                          ) : (
                            <div style={{width:"100%",height:90,borderRadius:8,border:"1px dashed #CCC",background:"#fff",display:"flex",alignItems:"center",justifyContent:"center",color:"#AAA",fontSize:12,marginBottom:10}}>
                              No image
                            </div>
                          )}
                          <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
                            <label style={{cursor:"pointer",background:"#F5F5F5",border:"1px solid #E5E5E5",padding:"6px 12px",borderRadius:8,fontSize:12,color:"#5B21B6",fontWeight:600}}>
                              {heroSlideUploading === n ? "Uploading..." : "Upload"}
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                style={{display:"none"}}
                                disabled={heroSlideUploading !== null}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) uploadHeroSlideAdmin(n, file);
                                  e.target.value = "";
                                }}
                              />
                            </label>
                            {url && (
                              <button
                                type="button"
                                style={{background:"none",border:"none",color:"#DC2626",cursor:"pointer",fontSize:12}}
                                onClick={() => {
                                  setSiteContent((s) => ({ ...s, [key]: "" }));
                                  saveContent([key]);
                                }}
                              >
                                ✕ Remove
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{marginTop:16}}
                    disabled={contentSaving}
                    onClick={() => saveContent(["hero_slide_1", "hero_slide_2", "hero_slide_3", "hero_slide_4"])}
                  >
                    {contentSaving ? "Saving..." : "💾 Save All Slides"}
                  </button>
                </div>

                <div style={{marginTop:28,paddingTop:24,borderTop:"1px solid #E5E5E5"}}>
                  <div style={{fontSize:15,fontWeight:700,color:"#111",marginBottom:16}}>📞 Contact Details</div>
                  <div className="modal-field">
                    <label>WhatsApp Number</label>
                    <input
                      className="modal-field"
                      style={{width:"100%"}}
                      value={siteContent.contact_whatsapp||siteContent.whatsapp_number||""}
                      onChange={e=>setSiteContent(s=>({...s,contact_whatsapp:e.target.value,whatsapp_number:e.target.value}))}
                      placeholder="923334800181"
                    />
                    <div style={{fontSize:11,color:"#888",marginTop:4}}>(without + sign)</div>
                  </div>
                  <div className="modal-field">
                    <label>Phone Number</label>
                    <input
                      className="modal-field"
                      style={{width:"100%"}}
                      value={siteContent.contact_phone||""}
                      onChange={e=>setSiteContent(s=>({...s,contact_phone:e.target.value}))}
                      placeholder="+923334800181"
                    />
                  </div>
                  <div className="modal-field">
                    <label>Email Address</label>
                    <input
                      className="modal-field"
                      style={{width:"100%"}}
                      value={siteContent.contact_email||""}
                      onChange={e=>setSiteContent(s=>({...s,contact_email:e.target.value}))}
                      placeholder="info@sandy.com.pk"
                    />
                  </div>
                  <div className="modal-field">
                    <label>Telegram Handle</label>
                    <input
                      className="modal-field"
                      style={{width:"100%"}}
                      value={siteContent.contact_telegram||""}
                      onChange={e=>setSiteContent(s=>({...s,contact_telegram:e.target.value}))}
                      placeholder=""
                    />
                  </div>
                  <button
                    className="btn-primary"
                    style={{marginTop:8}}
                    disabled={contentSaving}
                    onClick={()=>saveContent(["contact_whatsapp","whatsapp_number","contact_phone","contact_email","contact_telegram"])}
                  >
                    {contentSaving?"Saving...":"💾 Save Contact Details"}
                  </button>
                </div>

                <button className="btn-primary" style={{marginTop:12}} disabled={contentSaving} onClick={()=>saveContent(["site_title","site_tagline","site_meta_description","site_keywords","whatsapp_btn_title","social_instagram","social_facebook","social_tiktok"])}>
                  {contentSaving?"Saving...":"💾 Save Settings"}
                </button>
              </div>
            </div>
          )}

          {/* ✏️ CONTENT EDITOR */}
          {tab==="pages" && (
            <div>
              {contentMsg && <div data-content-msg={contentMsg==="Saved"?"success":"error"} style={{marginBottom:16,padding:"10px 16px",background:(contentMsg==="Saved"||contentMsg.startsWith("✅"))?"rgba(0,200,100,0.1)":"rgba(255,68,68,0.1)",border:`1px solid ${(contentMsg==="Saved"||contentMsg.startsWith("✅"))?"rgba(0,200,100,0.3)":"rgba(255,68,68,0.25)"}`,borderRadius:10,fontSize:13,color:(contentMsg==="Saved"||contentMsg.startsWith("✅"))?"#00c864":"#ff6666"}}>{contentMsg}</div>}

              <div style={{marginBottom:18,padding:"14px 16px",background:"#F5F3FF",border:"1px solid #DDD6FE",borderRadius:12,fontSize:13,color:"#4C1D95",lineHeight:1.55}}>
                <strong>Yahan se website ka saara text update hota hai</strong> (Products jaisa rich editor — bold, headings, links, lists).
                <br />Left menu → <strong>Content Editor</strong> → Home / About / Contact / Footer → Save.
                <br /><span style={{opacity:0.85}}>Page Builder drives homepage featured-products header, Why Choose Us cards, testimonials, newsletter, and (if visible) the main hero title. Content Editor drives slider hero, buttons, stats, trust bar, service list, about/contact/footer/legal text.</span>
              </div>

              <div style={{display:"flex",gap:10,marginBottom:20,flexWrap:"wrap"}}>
                {[["home","🏠 Home"],["about","ℹ️ About"],["contact","📞 Contact"],["products","🛍️ Products"],["shop","📦 Product Page"],["cart","🛒 Cart"],["tracking","📍 Tracking"],["faq","❓ FAQ"],["blog","📝 Blog"],["nav","🧭 Nav & Footer"],["legal","⚖️ Legal"]].map(([k,l])=>(
                  <button key={k} className={`action-btn ${activePage===k?"btn-verify":"btn-view"}`} style={{padding:"10px 20px",fontSize:13}} onClick={()=>setActivePage(k)}>{l}</button>
                ))}
              </div>

              {/* HOME */}
              {activePage==="home" && (
                <div className="section-card" style={{padding:24}}>
                  <div className="section-header" style={{marginBottom:20}}><div className="section-title">🏠 Home Page Content</div></div>
                  <div className="modal-field">
                    <label>Meta Title <span style={{fontSize:11,color:(siteContent.home_meta_title||"").length>55?"#ff6666":(siteContent.home_meta_title||"").length>40?"#00c864":"rgba(255,255,255,0.3)"}}>{(siteContent.home_meta_title||"").length}/60</span></label>
                    <input style={{width:"100%"}} maxLength={60} value={siteContent.home_meta_title||""} onChange={e=>setSiteContent(s=>({...s,home_meta_title:e.target.value}))} placeholder="S&Y — Quality products, delivered across Pakistan" />
                  </div>
                  <div className="modal-field">
                    <label>Meta Description <span style={{fontSize:11,color:(siteContent.home_meta_description||"").length>160?"#ff6666":(siteContent.home_meta_description||"").length>120?"#00c864":"rgba(255,255,255,0.3)"}}>{(siteContent.home_meta_description||"").length}/180</span></label>
                    <textarea rows={3} style={{width:"100%",resize:"vertical"}} maxLength={180} value={siteContent.home_meta_description||""} onChange={e=>setSiteContent(s=>({...s,home_meta_description:e.target.value}))} placeholder="Handpicked quality, authentic products, fast delivery." />
                  </div>

                  <div style={{margin:"20px 0 12px",paddingTop:16,borderTop:"1px solid rgba(255,255,255,0.08)",fontSize:13,fontWeight:700,color:"#5B21B6"}}>TOP HERO / SLIDER (title + subtitle above products)</div>
                  <div className="modal-field"><label>Top Hero Title</label><input style={{width:"100%"}} value={siteContent.home_top_hero_title||""} onChange={e=>setSiteContent(s=>({...s,home_top_hero_title:e.target.value}))} placeholder="S&Y — Quality products, delivered across Pakistan" /></div>
                  <div className="modal-field"><label>Top Hero Subtitle</label><textarea rows={2} style={{width:"100%",resize:"vertical"}} value={siteContent.home_top_hero_subtitle||""} onChange={e=>setSiteContent(s=>({...s,home_top_hero_subtitle:e.target.value}))} placeholder="Quality products, delivered across Pakistan" /></div>

                  <div style={{margin:"20px 0 12px",paddingTop:16,borderTop:"1px solid rgba(255,255,255,0.08)",fontSize:13,fontWeight:700,color:"#5B21B6"}}>MAIN HERO (below products — title, buttons, features, stats)</div>
                  <div className="modal-field"><label>Main Hero Tag (small label above title)</label><input style={{width:"100%"}} value={siteContent.home_hero_tag||""} onChange={e=>setSiteContent(s=>({...s,home_hero_tag:e.target.value}))} placeholder="S&Y · Pakistan" /></div>
                  <div className="modal-field"><label>Main Hero Title</label><input style={{width:"100%"}} value={siteContent.home_hero_title||""} onChange={e=>setSiteContent(s=>({...s,home_hero_title:e.target.value}))} placeholder="Your Pakistani Online Store" /></div>
                  <div className="modal-field"><label>Main Hero Subtitle</label><textarea rows={3} style={{width:"100%",resize:"vertical"}} value={siteContent.home_hero_subtitle||""} onChange={e=>setSiteContent(s=>({...s,home_hero_subtitle:e.target.value}))} placeholder="S&Y is your Pakistani online store for accessories, gadgets and everyday essentials." /></div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                    <div className="modal-field"><label>Primary Button Text</label><input style={{width:"100%"}} value={siteContent.home_hero_btn_text||""} onChange={e=>setSiteContent(s=>({...s,home_hero_btn_text:e.target.value}))} placeholder="Shop Now" /></div>
                    <div className="modal-field"><label>Primary Button Link</label><input style={{width:"100%"}} value={siteContent.home_hero_btn_link||""} onChange={e=>setSiteContent(s=>({...s,home_hero_btn_link:e.target.value}))} placeholder="/products" /></div>
                    <div className="modal-field" style={{gridColumn:"1 / -1"}}>
                      <label style={{display:"flex",alignItems:"center",gap:10,cursor:"pointer",userSelect:"none"}}>
                        <input
                          type="checkbox"
                          checked={(siteContent.home_hero_btn_show ?? "1") !== "0"}
                          onChange={e=>setSiteContent(s=>({...s,home_hero_btn_show:e.target.checked?"1":"0"}))}
                        />
                        Show Primary Button (Shop Now) on website
                      </label>
                    </div>
                    <div className="modal-field"><label>Secondary Button Text</label><input style={{width:"100%"}} value={siteContent.home_hero_btn2_text||""} onChange={e=>setSiteContent(s=>({...s,home_hero_btn2_text:e.target.value}))} placeholder="Learn More" /></div>
                    <div className="modal-field"><label>Secondary Button Link</label><input style={{width:"100%"}} value={siteContent.home_hero_btn2_link||""} onChange={e=>setSiteContent(s=>({...s,home_hero_btn2_link:e.target.value}))} placeholder="/about" /></div>
                    <div className="modal-field" style={{gridColumn:"1 / -1"}}>
                      <label style={{display:"flex",alignItems:"center",gap:10,cursor:"pointer",userSelect:"none"}}>
                        <input
                          type="checkbox"
                          checked={(siteContent.home_hero_btn2_show ?? "1") !== "0"}
                          onChange={e=>setSiteContent(s=>({...s,home_hero_btn2_show:e.target.checked?"1":"0"}))}
                        />
                        Show Secondary Button (Learn More) on website
                      </label>
                    </div>
                  </div>
                  <div className="modal-field">
                    <label>Service / Features Content (rich editor — headings, bold, links, lists)</label>
                    <p style={{fontSize:12,color:"#666",margin:"0 0 8px",lineHeight:1.4}}>
                      Product description jaisa editor. Full service info, headings, bullet lists aur links add kar sakte ho. Ye Main Hero ke right side pe dikhega.
                    </p>
                    <TipTapEditor
                      content={toEditorHtml(siteContent.home_features_list || "")}
                      onChange={(html) => setSiteContent((s) => ({ ...s, home_features_list: html }))}
                      placeholder="Write about your service… Use headings, bold, lists, and links."
                    />
                  </div>

                  <div style={{margin:"16px 0 10px",fontSize:13,fontWeight:700,color:"#5B21B6"}}>STATS (shown under Main Hero)</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                    <div className="modal-field"><label>Stat 1 Number</label><input style={{width:"100%"}} value={siteContent.home_stat1_num||""} onChange={e=>setSiteContent(s=>({...s,home_stat1_num:e.target.value}))} placeholder="500+" /></div>
                    <div className="modal-field"><label>Stat 1 Label</label><input style={{width:"100%"}} value={siteContent.home_stat1_label||""} onChange={e=>setSiteContent(s=>({...s,home_stat1_label:e.target.value}))} placeholder="Happy Customers" /></div>
                    <div className="modal-field"><label>Stat 2 Number</label><input style={{width:"100%"}} value={siteContent.home_stat2_num||""} onChange={e=>setSiteContent(s=>({...s,home_stat2_num:e.target.value}))} placeholder="4.9★" /></div>
                    <div className="modal-field"><label>Stat 2 Label</label><input style={{width:"100%"}} value={siteContent.home_stat2_label||""} onChange={e=>setSiteContent(s=>({...s,home_stat2_label:e.target.value}))} placeholder="Average Rating" /></div>
                    <div className="modal-field"><label>Stat 3 Number</label><input style={{width:"100%"}} value={siteContent.home_stat3_num||""} onChange={e=>setSiteContent(s=>({...s,home_stat3_num:e.target.value}))} placeholder="24/7" /></div>
                    <div className="modal-field"><label>Stat 3 Label</label><input style={{width:"100%"}} value={siteContent.home_stat3_label||""} onChange={e=>setSiteContent(s=>({...s,home_stat3_label:e.target.value}))} placeholder="Support" /></div>
                  </div>

                  <div style={{margin:"16px 0 10px",fontSize:13,fontWeight:700,color:"#5B21B6"}}>TRUST BAR (4 items under the slider)</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                    <div className="modal-field"><label>Trust 1 Title</label><input style={{width:"100%"}} value={siteContent.home_trust_1_title||""} onChange={e=>setSiteContent(s=>({...s,home_trust_1_title:e.target.value}))} /></div>
                    <div className="modal-field"><label>Trust 1 Subtitle</label><input style={{width:"100%"}} value={siteContent.home_trust_1_sub||""} onChange={e=>setSiteContent(s=>({...s,home_trust_1_sub:e.target.value}))} /></div>
                    <div className="modal-field"><label>Trust 2 Title</label><input style={{width:"100%"}} value={siteContent.home_trust_2_title||""} onChange={e=>setSiteContent(s=>({...s,home_trust_2_title:e.target.value}))} /></div>
                    <div className="modal-field"><label>Trust 2 Subtitle</label><input style={{width:"100%"}} value={siteContent.home_trust_2_sub||""} onChange={e=>setSiteContent(s=>({...s,home_trust_2_sub:e.target.value}))} /></div>
                    <div className="modal-field"><label>Trust 3 Title</label><input style={{width:"100%"}} value={siteContent.home_trust_3_title||""} onChange={e=>setSiteContent(s=>({...s,home_trust_3_title:e.target.value}))} /></div>
                    <div className="modal-field"><label>Trust 3 Subtitle</label><input style={{width:"100%"}} value={siteContent.home_trust_3_sub||""} onChange={e=>setSiteContent(s=>({...s,home_trust_3_sub:e.target.value}))} /></div>
                    <div className="modal-field"><label>Trust 4 Title</label><input style={{width:"100%"}} value={siteContent.home_trust_4_title||""} onChange={e=>setSiteContent(s=>({...s,home_trust_4_title:e.target.value}))} /></div>
                    <div className="modal-field"><label>Trust 4 Subtitle</label><input style={{width:"100%"}} value={siteContent.home_trust_4_sub||""} onChange={e=>setSiteContent(s=>({...s,home_trust_4_sub:e.target.value}))} /></div>
                  </div>

                  <div className="modal-field"><label>Tagline</label><input style={{width:"100%"}} value={siteContent.home_tagline||""} onChange={e=>setSiteContent(s=>({...s,home_tagline:e.target.value}))} placeholder="Fast. Reliable. Affordable." /></div>
                  <div style={{margin:"16px 0 10px",fontSize:13,fontWeight:700,color:"#5B21B6"}}>FEATURED PRODUCTS / SEARCH / NEWSLETTER CHROME</div>
                  <CmsField label="View All Products Label" k="home_view_all_label" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="View All Products Link" k="home_view_all_link" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Search Placeholder" k="home_search_placeholder" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Search Button" k="home_search_btn" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Why Choose Us Tag" k="home_features_tag" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Newsletter Placeholder" k="home_newsletter_placeholder" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Newsletter Thank You" k="home_newsletter_thanks" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <button className="btn-primary" disabled={contentSaving} onClick={()=>saveContent([
                    "home_meta_title","home_meta_description",
                    "home_top_hero_title","home_top_hero_subtitle",
                    "home_hero_tag","home_hero_title","home_hero_subtitle",
                    "home_hero_btn_text","home_hero_btn_link","home_hero_btn_show","home_hero_btn2_text","home_hero_btn2_link","home_hero_btn2_show",
                    "home_features_list",
                    "home_stat1_num","home_stat1_label","home_stat2_num","home_stat2_label","home_stat3_num","home_stat3_label",
                    "home_trust_1_title","home_trust_1_sub","home_trust_2_title","home_trust_2_sub","home_trust_3_title","home_trust_3_sub","home_trust_4_title","home_trust_4_sub",
                    "home_tagline","home_view_all_label","home_view_all_link","home_search_placeholder","home_search_btn","home_features_tag","home_newsletter_placeholder","home_newsletter_thanks",
                  ])}>{contentSaving?"Saving...":"💾 Save Home"}</button>
                </div>
              )}

              {/* ABOUT */}
              {activePage==="about" && (
                <div className="section-card" style={{padding:24}}>
                  <div className="section-header" style={{marginBottom:20}}><div className="section-title">ℹ️ About Page Content</div></div>
                  <div className="modal-field"><label>Page Title</label><input style={{width:"100%"}} value={siteContent.about_title||""} onChange={e=>setSiteContent(s=>({...s,about_title:e.target.value}))} /></div>
                  <div className="modal-field">
                    <label>Main Description (rich editor)</label>
                    <TipTapEditor
                      content={toEditorHtml(siteContent.about_description || "")}
                      onChange={(html) => setSiteContent((s) => ({ ...s, about_description: html }))}
                      placeholder="Full about / service story with formatting..."
                    />
                  </div>
                  <div className="modal-field">
                    <label>Mission Statement (rich editor)</label>
                    <TipTapEditor
                      content={toEditorHtml(siteContent.about_mission || "")}
                      onChange={(html) => setSiteContent((s) => ({ ...s, about_mission: html }))}
                      placeholder="Mission text with headings, bold, links..."
                    />
                  </div>
                  <div className="modal-field">
                    <label>Extra Story Paragraphs</label>
                    <textarea rows={4} style={{width:"100%",resize:"vertical"}} value={siteContent.about_story_extra||""} onChange={e=>setSiteContent(s=>({...s,about_story_extra:e.target.value}))} placeholder="Additional paragraphs under the mission..." />
                  </div>
                  <div style={{margin:"16px 0 10px",fontSize:13,fontWeight:700,color:"#5B21B6"}}>ABOUT STATS</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                    {[1,2,3,4,5].map((n)=>(
                      <Fragment key={n}>
                        <div className="modal-field"><label>Stat {n} Number</label><input style={{width:"100%"}} value={siteContent[`about_stat${n}_num`]||""} onChange={e=>setSiteContent(s=>({...s,[`about_stat${n}_num`]:e.target.value}))} /></div>
                        <div className="modal-field"><label>Stat {n} Label</label><input style={{width:"100%"}} value={siteContent[`about_stat${n}_label`]||""} onChange={e=>setSiteContent(s=>({...s,[`about_stat${n}_label`]:e.target.value}))} /></div>
                      </Fragment>
                    ))}
                  </div>
                  <div className="modal-field"><label>CTA Title</label><input style={{width:"100%"}} value={siteContent.about_cta_title||""} onChange={e=>setSiteContent(s=>({...s,about_cta_title:e.target.value}))} /></div>
                  <div className="modal-field"><label>CTA Subtitle</label><input style={{width:"100%"}} value={siteContent.about_cta_sub||""} onChange={e=>setSiteContent(s=>({...s,about_cta_sub:e.target.value}))} /></div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                    <CmsField label="CTA Button 1 Text" k="about_cta_btn1_text" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="CTA Button 1 Link" k="about_cta_btn1_link" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="CTA Button 2 Text" k="about_cta_btn2_text" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="CTA Button 2 Link" k="about_cta_btn2_link" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  </div>
                  <CmsField label="Hero Tag" k="about_hero_tag" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Story Tag" k="about_story_tag" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Story Heading" k="about_story_heading" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Values Tag" k="about_values_tag" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Journey Tag" k="about_journey_tag" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Journey Title" k="about_journey_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <div style={{margin:"16px 0 10px",fontSize:13,fontWeight:700,color:"#5B21B6"}}>STORY POINTS (4)</div>
                  {[1,2,3,4].map(n=>(
                    <div key={n} style={{display:"grid",gridTemplateColumns:"80px 1fr 1fr",gap:10,marginBottom:8}}>
                      <CmsField label={`Icon ${n}`} k={`about_point${n}_icon`} siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                      <CmsField label={`Title ${n}`} k={`about_point${n}_title`} siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                      <CmsField label={`Desc ${n}`} k={`about_point${n}_desc`} siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} area />
                    </div>
                  ))}
                  <div style={{margin:"16px 0 10px",fontSize:13,fontWeight:700,color:"#5B21B6"}}>TIMELINE (5)</div>
                  {[1,2,3,4,5].map(n=>(
                    <div key={n} style={{display:"grid",gridTemplateColumns:"80px 80px 1fr",gap:10,marginBottom:8}}>
                      <CmsField label={`Year ${n}`} k={`about_tl${n}_year`} siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                      <CmsField label={`Icon ${n}`} k={`about_tl${n}_icon`} siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                      <CmsField label={`Title ${n}`} k={`about_tl${n}_title`} siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                      <CmsField label={`Desc ${n}`} k={`about_tl${n}_desc`} siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} area />
                    </div>
                  ))}
                  <p style={{fontSize:12,color:"#888",margin:"8px 0 16px"}}>Values / mission cards: edit in <strong>Page Builder → About</strong>.</p>
                  <button className="btn-primary" disabled={contentSaving} onClick={()=>saveContent([
                    "about_title","about_description","about_mission","about_story_extra","about_cta_title","about_cta_sub",
                    "about_cta_btn1_text","about_cta_btn1_link","about_cta_btn2_text","about_cta_btn2_link",
                    "about_hero_tag","about_story_tag","about_story_heading","about_values_tag","about_journey_tag","about_journey_title",
                    "about_stat1_num","about_stat1_label","about_stat2_num","about_stat2_label","about_stat3_num","about_stat3_label","about_stat4_num","about_stat4_label","about_stat5_num","about_stat5_label",
                    ...[1,2,3,4].flatMap(n=>[`about_point${n}_icon`,`about_point${n}_title`,`about_point${n}_desc`]),
                    ...[1,2,3,4,5].flatMap(n=>[`about_tl${n}_year`,`about_tl${n}_icon`,`about_tl${n}_title`,`about_tl${n}_desc`]),
                  ])}>{contentSaving?"Saving...":"💾 Save About"}</button>
                </div>
              )}

              {/* CONTACT */}
              {activePage==="contact" && (
                <div className="section-card" style={{padding:24}}>
                  <div className="section-header" style={{marginBottom:20}}><div className="section-title">📞 Contact Page Content</div></div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,marginBottom:16}}>
                    <div className="modal-field"><label>Page Title</label><input style={{width:"100%"}} value={siteContent.contact_title||""} onChange={e=>setSiteContent(s=>({...s,contact_title:e.target.value}))} /></div>
                    <div className="modal-field"><label>Page Subtitle</label><input style={{width:"100%"}} value={siteContent.contact_subtitle||""} onChange={e=>setSiteContent(s=>({...s,contact_subtitle:e.target.value}))} /></div>
                    <div className="modal-field"><label>Phone Number</label><input style={{width:"100%"}} value={siteContent.contact_phone||""} onChange={e=>setSiteContent(s=>({...s,contact_phone:e.target.value}))} /></div>
                    <div className="modal-field"><label>Email Address</label><input style={{width:"100%"}} value={siteContent.contact_email||""} onChange={e=>setSiteContent(s=>({...s,contact_email:e.target.value}))} /></div>
                    <div className="modal-field"><label>WhatsApp (numbers only)</label><input style={{width:"100%"}} value={siteContent.contact_whatsapp||""} onChange={e=>setSiteContent(s=>({...s,contact_whatsapp:e.target.value,whatsapp_number:e.target.value}))} placeholder="923334800181" /></div>
                    <div className="modal-field"><label>Telegram Handle</label><input style={{width:"100%"}} value={siteContent.contact_telegram||""} onChange={e=>setSiteContent(s=>({...s,contact_telegram:e.target.value}))} placeholder="optional" /></div>
                    <div className="modal-field"><label>Business Hours</label><input style={{width:"100%"}} value={siteContent.contact_hours||""} onChange={e=>setSiteContent(s=>({...s,contact_hours:e.target.value}))} /></div>
                    <div className="modal-field"><label>Address</label><input style={{width:"100%"}} value={siteContent.contact_address||""} onChange={e=>setSiteContent(s=>({...s,contact_address:e.target.value}))} /></div>
                    <CmsField label="Page Tag" k="contact_tag" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="WhatsApp Card Title" k="contact_wa_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="WhatsApp Card Subtitle" k="contact_wa_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Telegram Card Title" k="contact_tg_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Telegram Card Subtitle" k="contact_tg_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Email Card Title" k="contact_email_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Email Card Subtitle" k="contact_email_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Hours Card Title" k="contact_hours_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Hours Card Subtitle" k="contact_hours_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Address Card Title" k="contact_address_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Address Card Subtitle" k="contact_address_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Form Title" k="contact_form_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Success Title" k="contact_success_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Success Message" k="contact_success_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} area />
                  </div>
                  <button className="btn-primary" disabled={contentSaving} onClick={()=>saveContent(["contact_title","contact_subtitle","contact_phone","contact_email","contact_whatsapp","whatsapp_number","contact_telegram","contact_hours","contact_address","contact_tag","contact_wa_title","contact_wa_sub","contact_tg_title","contact_tg_sub","contact_email_title","contact_email_sub","contact_hours_title","contact_hours_sub","contact_address_title","contact_address_sub","contact_form_title","contact_success_title","contact_success_sub"])}>{contentSaving?"Saving...":"💾 Save Contact"}</button>
                </div>
              )}

              {activePage==="products" && (
                <div className="section-card" style={{padding:24}}>
                  <div className="section-header" style={{marginBottom:20}}><div className="section-title">🛍️ Products Listing Copy</div></div>
                  <CmsField label="Page Tag" k="products_tag" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Page Title" k="products_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Banner (use {phone} for WhatsApp number)" k="products_banner" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} area />
                  <CmsField label="Empty State" k="products_empty" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Min Price Placeholder" k="products_min" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Max Price Placeholder" k="products_max" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Apply Button" k="products_apply" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Related products (1 = on, 0 = off)" k="product_related_enabled" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Related products title" k="product_related_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="How many (2–8)" k="product_related_count" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Fill with other products (1/0)" k="product_related_fill" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <button className="btn-primary" disabled={contentSaving} onClick={()=>saveContent(["products_tag","products_title","products_banner","products_empty","products_min","products_max","products_apply","product_related_enabled","product_related_title","product_related_count","product_related_fill"])}>{contentSaving?"Saving...":"💾 Save Products Copy"}</button>
                </div>
              )}

              {activePage==="shop" && (
                <div className="section-card" style={{padding:24}}>
                  <div className="section-header" style={{marginBottom:20}}><div className="section-title">📦 Product Detail Copy</div></div>
                  <CmsField label="Back Link" k="pdp_back" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Pill: COD" k="pdp_pill_cod" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Pill: Delivery" k="pdp_pill_delivery" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Pill: Region" k="pdp_pill_region" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Help Note (use {phone})" k="pdp_help" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} area />
                  <CmsField label="Add to Cart" k="pdp_add" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Added to Cart" k="pdp_added" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Remove from Cart" k="pdp_remove" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="View Cart Link" k="pdp_view_cart" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="About Heading" k="pdp_about" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Included Heading" k="pdp_included" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <button className="btn-primary" disabled={contentSaving} onClick={()=>saveContent(["pdp_back","pdp_pill_cod","pdp_pill_delivery","pdp_pill_region","pdp_help","pdp_add","pdp_added","pdp_remove","pdp_view_cart","pdp_about","pdp_included"])}>{contentSaving?"Saving...":"💾 Save Product Page"}</button>
                </div>
              )}

              {activePage==="cart" && (
                <div className="section-card" style={{padding:24}}>
                  <div className="section-header" style={{marginBottom:20}}><div className="section-title">🛒 Cart & Checkout Copy</div></div>
                  <p style={{fontSize:12,color:"#888",marginBottom:16}}>Tax rates and labels are managed in the Tax tab. Provinces and payment method values stay in code. Only display labels are here.</p>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                    <CmsField label="Cart Tag" k="cart_tag" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Cart Title" k="cart_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Checkout Tag" k="checkout_tag" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Checkout Title" k="checkout_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Empty Title" k="cart_empty_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Empty Subtitle" k="cart_empty_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Empty Button" k="cart_empty_btn" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Empty Button Link" k="cart_empty_link" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Summary Heading" k="cart_summary" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Subtotal" k="cart_subtotal" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Shipping" k="cart_shipping" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Free Shipping Label" k="cart_shipping_free" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Total" k="cart_total" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Checkout Button" k="cart_checkout_btn" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Place Order Button" k="cart_place_btn" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Policy Note (before links)" k="cart_policy_prefix" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Placing Label" k="cart_placing" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Details Heading" k="cart_details_heading" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Payment Heading" k="cart_pay_heading" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="COD Label" k="cart_pay_cod_label" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="COD Subtitle" k="cart_pay_cod_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="JazzCash Label" k="cart_pay_jazz_label" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="JazzCash Subtitle" k="cart_pay_jazz_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Easypaisa Label" k="cart_pay_easy_label" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Easypaisa Subtitle" k="cart_pay_easy_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Bank Label" k="cart_pay_bank_label" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Bank Subtitle" k="cart_pay_bank_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Success Title" k="order_success_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Success Track Button" k="order_success_track" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Success Track Link" k="order_success_track_link" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  </div>
                  <CmsField label="Delivery Note" k="cart_delivery_note" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} area />
                  <CmsField label="Prepaid Help" k="cart_prepaid_help" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} area />
                  <CmsField label="Success Subtitle" k="order_success_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} area />
                  <CmsField label="Success WhatsApp CTA" k="order_success_wa" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Success WhatsApp Note" k="order_success_wa_note" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} area />
                  <CmsField label="Error: required field" k="cart_err_required" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Error: phone" k="cart_err_phone" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Error: email" k="cart_err_email" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Error: province" k="cart_err_province" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Free-delivery progress bar (1 = on, 0 = off)" k="cart_freeship_bar_enabled" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Free-delivery progress text ({amount} = remaining amount)" k="cart_freeship_progress" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Free-delivery unlocked text" k="cart_freeship_unlocked" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <button className="btn-primary" disabled={contentSaving} onClick={()=>saveContent(["cart_tag","cart_title","checkout_tag","checkout_title","cart_empty_title","cart_empty_sub","cart_empty_btn","cart_empty_link","cart_summary","cart_subtotal","cart_shipping","cart_shipping_free","cart_total","cart_checkout_btn","cart_place_btn","cart_policy_prefix","cart_placing","cart_details_heading","cart_pay_heading","cart_pay_cod_label","cart_pay_cod_sub","cart_pay_jazz_label","cart_pay_jazz_sub","cart_pay_easy_label","cart_pay_easy_sub","cart_pay_bank_label","cart_pay_bank_sub","cart_delivery_note","cart_prepaid_help","order_success_title","order_success_sub","order_success_wa","order_success_wa_note","order_success_track","order_success_track_link","cart_err_required","cart_err_phone","cart_err_email","cart_err_province","cart_freeship_bar_enabled","cart_freeship_progress","cart_freeship_unlocked"])}>{contentSaving?"Saving...":"💾 Save Cart Copy"}</button>
                </div>
              )}

              {activePage==="tracking" && (
                <div className="section-card" style={{padding:24}}>
                  <div className="section-header" style={{marginBottom:20}}><div className="section-title">📍 Order Tracking Copy</div></div>
                  <CmsField label="Tag" k="tracking_tag" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Title" k="tracking_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Subtitle" k="tracking_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} area />
                  <CmsField label="Placeholder" k="tracking_placeholder" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Track Button" k="tracking_btn" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Help Title" k="tracking_help_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Help Subtitle" k="tracking_help_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} area />
                  <CmsField label="Help Button" k="tracking_help_btn" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <button className="btn-primary" disabled={contentSaving} onClick={()=>saveContent(["tracking_tag","tracking_title","tracking_sub","tracking_placeholder","tracking_btn","tracking_help_title","tracking_help_sub","tracking_help_btn"])}>{contentSaving?"Saving...":"💾 Save Tracking Copy"}</button>
                </div>
              )}

              {/* NAV + FOOTER */}
              {activePage==="nav" && (
                <div className="section-card" style={{padding:24}}>
                  <div className="section-header" style={{marginBottom:20}}><div className="section-title">🧭 Nav & Footer Labels</div></div>
                  <p style={{fontSize:12,color:"#888",marginBottom:16}}>Link destinations stay structural (routes). Labels and social URLs are editable.</p>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                    <CmsField label="Nav: Home" k="nav_home" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Nav: Products" k="nav_products" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Nav: Track Order" k="nav_track" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Nav: Blog" k="nav_blog" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Nav: Contact" k="nav_contact" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Cart Button" k="nav_cart_label" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Shop Now Button" k="nav_shop_label" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Footer: Privacy" k="footer_privacy" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Footer: Terms" k="footer_terms" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Footer: Refund" k="footer_refund" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Footer: Shipping" k="footer_shipping" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                    <CmsField label="Footer: FAQ" k="footer_faq" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  </div>
                  <CmsField label="Footer copyright" k="footer_text" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Footer tagline" k="footer_tagline" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <button className="btn-primary" disabled={contentSaving} onClick={()=>saveContent(["nav_home","nav_products","nav_track","nav_blog","nav_contact","nav_cart_label","nav_shop_label","footer_privacy","footer_terms","footer_refund","footer_shipping","footer_faq","footer_text","footer_tagline"])}>{contentSaving?"Saving...":"💾 Save Nav & Footer"}</button>
                </div>
              )}

              {activePage==="faq" && (
                <div className="section-card" style={{padding:24}}>
                  <div className="section-header" style={{marginBottom:20}}><div className="section-title">❓ FAQ Page Copy</div></div>
                  <p style={{fontSize:12,color:"#888",marginBottom:16}}>Questions themselves are edited in the <strong>FAQs</strong> tab. These fields are the page title and help box.</p>
                  <div className="modal-field"><label>Page Title</label><input style={{width:"100%"}} value={siteContent.faq_title||""} onChange={e=>setSiteContent(s=>({...s,faq_title:e.target.value}))} /></div>
                  <div className="modal-field"><label>Page Subtitle</label><textarea rows={2} style={{width:"100%",resize:"vertical"}} value={siteContent.faq_subtitle||""} onChange={e=>setSiteContent(s=>({...s,faq_subtitle:e.target.value}))} /></div>
                  <div className="modal-field"><label>Help Box Title</label><input style={{width:"100%"}} value={siteContent.faq_help_title||""} onChange={e=>setSiteContent(s=>({...s,faq_help_title:e.target.value}))} /></div>
                  <div className="modal-field"><label>Help Box Subtitle</label><textarea rows={2} style={{width:"100%",resize:"vertical"}} value={siteContent.faq_help_sub||""} onChange={e=>setSiteContent(s=>({...s,faq_help_sub:e.target.value}))} /></div>
                  <CmsField label="Page Tag" k="faq_tag" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="WhatsApp Button" k="faq_btn_whatsapp" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Telegram Button" k="faq_btn_telegram" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Contact Form Button" k="faq_btn_contact" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <button className="btn-primary" disabled={contentSaving} onClick={()=>saveContent(["faq_title","faq_subtitle","faq_help_title","faq_help_sub","faq_tag","faq_btn_whatsapp","faq_btn_telegram","faq_btn_contact"])}>{contentSaving?"Saving...":"💾 Save FAQ Copy"}</button>
                </div>
              )}

              {activePage==="blog" && (
                <div className="section-card" style={{padding:24}}>
                  <div className="section-header" style={{marginBottom:20}}><div className="section-title">📝 Blog Page Copy</div></div>
                  <p style={{fontSize:12,color:"#888",marginBottom:16}}>Posts are edited in the <strong>Blog</strong> tab. These fields are the listing page header and newsletter box.</p>
                  <div className="modal-field"><label>Page Title</label><input style={{width:"100%"}} value={siteContent.blog_title||""} onChange={e=>setSiteContent(s=>({...s,blog_title:e.target.value}))} /></div>
                  <div className="modal-field"><label>Page Subtitle</label><textarea rows={2} style={{width:"100%",resize:"vertical"}} value={siteContent.blog_subtitle||""} onChange={e=>setSiteContent(s=>({...s,blog_subtitle:e.target.value}))} /></div>
                  <div className="modal-field"><label>Newsletter Title</label><input style={{width:"100%"}} value={siteContent.blog_newsletter_title||""} onChange={e=>setSiteContent(s=>({...s,blog_newsletter_title:e.target.value}))} /></div>
                  <div className="modal-field"><label>Newsletter Subtitle</label><textarea rows={2} style={{width:"100%",resize:"vertical"}} value={siteContent.blog_newsletter_sub||""} onChange={e=>setSiteContent(s=>({...s,blog_newsletter_sub:e.target.value}))} /></div>
                  <CmsField label="Page Tag" k="blog_tag" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Read More Label" k="blog_read_more" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Featured Label" k="blog_featured_label" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Newsletter Button" k="blog_newsletter_btn" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Newsletter Placeholder" k="blog_newsletter_placeholder" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Newsletter Thank You" k="blog_newsletter_thanks" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Post CTA Title" k="blog_post_cta_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Post CTA Subtitle" k="blog_post_cta_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} area />
                  <CmsField label="Post CTA Button" k="blog_post_cta_btn" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Post CTA Link" k="blog_post_cta_link" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Post FAQ Heading" k="blog_post_faq_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Empty state" k="blog_empty" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Updates box on (1/0)" k="blog_updates_enabled" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Updates subtitle" k="blog_updates_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} area />
                  <CmsField label="Updates button" k="blog_updates_btn" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <button className="btn-primary" disabled={contentSaving} onClick={()=>saveContent(["blog_title","blog_subtitle","blog_newsletter_title","blog_newsletter_sub","blog_tag","blog_read_more","blog_featured_label","blog_newsletter_btn","blog_newsletter_placeholder","blog_newsletter_thanks","blog_post_cta_title","blog_post_cta_sub","blog_post_cta_btn","blog_post_cta_link","blog_post_faq_title","blog_empty","blog_updates_enabled","blog_updates_sub","blog_updates_btn"])}>{contentSaving?"Saving...":"💾 Save Blog Copy"}</button>
                </div>
              )}

              {activePage==="legal" && (
                <div className="section-card" style={{padding:24}}>
                  <div className="section-header" style={{marginBottom:20}}><div className="section-title">⚖️ Legal Pages</div></div>
                  <p style={{fontSize:12,color:"#888",marginBottom:16}}>These bodies are editable. Headings (H2) become the page contents list automatically. {"{{contact_email}}"} and {"{{contact_phone}}"} are replaced with the store contact details. Clearing a body restores the default text.</p>
                  <div className="modal-field"><label>Privacy Title</label><input style={{width:"100%"}} value={siteContent.privacy_title||""} onChange={e=>setSiteContent(s=>({...s,privacy_title:e.target.value}))} /></div>
                  <div className="modal-field"><label>Privacy Last Updated</label><input style={{width:"100%"}} value={siteContent.privacy_updated||""} onChange={e=>setSiteContent(s=>({...s,privacy_updated:e.target.value}))} /></div>
                  <div className="modal-field"><label>Privacy Body</label><TipTapEditor content={toEditorHtml(siteContent.privacy_content || LEGAL_DEFAULT_HTML.privacy)} onChange={(html)=>setSiteContent(s=>({...s,privacy_content:html}))} placeholder="Leave empty to use the default privacy policy..." /></div>
                  <div className="modal-field"><label>Terms Title</label><input style={{width:"100%"}} value={siteContent.terms_title||""} onChange={e=>setSiteContent(s=>({...s,terms_title:e.target.value}))} /></div>
                  <div className="modal-field"><label>Terms Last Updated</label><input style={{width:"100%"}} value={siteContent.terms_updated||""} onChange={e=>setSiteContent(s=>({...s,terms_updated:e.target.value}))} /></div>
                  <div className="modal-field"><label>Terms Body</label><TipTapEditor content={toEditorHtml(siteContent.terms_content || LEGAL_DEFAULT_HTML.terms)} onChange={(html)=>setSiteContent(s=>({...s,terms_content:html}))} placeholder="Leave empty to use the default terms..." /></div>
                  <div className="modal-field"><label>Refund Title</label><input style={{width:"100%"}} value={siteContent.refund_title||""} onChange={e=>setSiteContent(s=>({...s,refund_title:e.target.value}))} /></div>
                  <div className="modal-field"><label>Refund Last Updated</label><input style={{width:"100%"}} value={siteContent.refund_updated||""} onChange={e=>setSiteContent(s=>({...s,refund_updated:e.target.value}))} /></div>
                  <div className="modal-field"><label>Refund Body</label><TipTapEditor content={toEditorHtml(siteContent.refund_content || LEGAL_DEFAULT_HTML.refund)} onChange={(html)=>setSiteContent(s=>({...s,refund_content:html}))} placeholder="Leave empty to use the default refund policy..." /></div>
                  <div className="modal-field"><label>Shipping Title</label><input style={{width:"100%"}} value={siteContent.shipping_title||""} onChange={e=>setSiteContent(s=>({...s,shipping_title:e.target.value}))} /></div>
                  <div className="modal-field"><label>Shipping Last Updated</label><input style={{width:"100%"}} value={siteContent.shipping_updated||""} onChange={e=>setSiteContent(s=>({...s,shipping_updated:e.target.value}))} /></div>
                  <div className="modal-field"><label>Shipping Body</label><TipTapEditor content={toEditorHtml(siteContent.shipping_content || LEGAL_DEFAULT_HTML.shipping)} onChange={(html)=>setSiteContent(s=>({...s,shipping_content:html}))} placeholder="Leave empty to use the default shipping policy..." /></div>
                  <CmsField label="Legal Tag" k="legal_tag" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <div style={{margin:"16px 0 10px",fontSize:13,fontWeight:700,color:"#5B21B6"}}>REFUND SUMMARY CARDS</div>
                  {[1,2,3,4].map(n=>(
                    <div key={n} style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:8}}>
                      <CmsField label={`Card ${n} Title`} k={`refund_sum${n}_title`} siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                      <CmsField label={`Card ${n} Text`} k={`refund_sum${n}_text`} siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} area />
                    </div>
                  ))}
                  <CmsField label="Refund CTA Title" k="refund_cta_title" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <CmsField label="Refund CTA Subtitle" k="refund_cta_sub" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} area />
                  <CmsField label="Refund CTA Button" k="refund_cta_btn" siteContent={siteContent} setSiteContent={setSiteContentAndClearMsg} />
                  <button className="btn-primary" disabled={contentSaving} onClick={()=>saveContent(["privacy_title","privacy_updated","privacy_content","terms_title","terms_updated","terms_content","refund_title","refund_updated","refund_content","shipping_title","shipping_updated","shipping_content","legal_tag","refund_sum1_title","refund_sum1_text","refund_sum2_title","refund_sum2_text","refund_sum3_title","refund_sum3_text","refund_sum4_title","refund_sum4_text","refund_cta_title","refund_cta_sub","refund_cta_btn"])}>{contentSaving?"Saving...":"💾 Save Legal"}</button>
                </div>
              )}
            </div>
          )}

          {tab==="redirects" && (
            <RedirectManager />
          )}
        </main>
      </div>
      <MediaPickerModal
        open={mediaPickerFor != null}
        onClose={() => setMediaPickerFor(null)}
        onSelect={(asset) => {
          if (mediaPickerFor === "product") setEditProduct((p) => ({ ...p, image: asset.url }));
          if (mediaPickerFor === "category") setEditCategory((c) => ({ ...c, image: asset.url }));
          if (mediaPickerFor === "blog") setEditBlog((p) => ({ ...p, featured_image: asset.url }));
          setMediaPickerFor(null);
        }}
      />
    </>
  );
}
