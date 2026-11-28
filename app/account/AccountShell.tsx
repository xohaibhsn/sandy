"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import SiteFooter from "@/components/SiteFooter";
import { CUSTOMER_TEXTS } from "@/lib/customerTexts";
import { accountFetch, type AccountMe } from "./accountClient";

export const accountStyles = `
  *, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }
  body { background:var(--bg); color:var(--ink); font-family:var(--font-body); overflow-x:hidden; }
  .acc-wrapper { position:relative; z-index:1; padding-top:100px; min-height:100vh; background:var(--bg); }
  .acc-header { max-width:800px; margin:0 auto; padding:40px 24px 20px; text-align:center; }
  .acc-tag { font-size:12px; letter-spacing:4px; text-transform:uppercase; color:var(--brand-ink); margin-bottom:12px; }
  .acc-title { font-family:var(--font-display); font-size:clamp(1.8rem,3vw,2.5rem); font-weight:800; letter-spacing:-0.03em; color:var(--ink); margin-bottom:10px; }
  .acc-sub { color:var(--text-4); font-size:15px; line-height:1.7; }
  .acc-tabs { max-width:760px; margin:0 auto; padding:0 24px; display:flex; flex-wrap:wrap; gap:8px; justify-content:center; align-items:center; }
  .acc-tab { padding:9px 18px; border-radius:30px; border:1px solid var(--line); color:var(--ink); text-decoration:none; font-size:12px; font-weight:600; letter-spacing:1px; text-transform:uppercase; background:var(--bg); cursor:pointer; font-family:var(--font-body); }
  .acc-tab:hover { border-color:var(--brand-ink); color:var(--brand-ink); }
  .acc-tab.active { background:var(--brand); border-color:var(--brand-ink); color:var(--inverse-fg); }
  .acc-content { max-width:700px; margin:32px auto 80px; padding:0 24px; }
  .acc-card { background:var(--bg); border:1px solid var(--line); border-radius:16px; padding:24px 28px; box-shadow:0 2px 12px rgba(var(--black-rgb), 0.08); margin-bottom:16px; }
  .acc-card h3 { font-family:var(--font-display); font-size:16px; font-weight:700; margin-bottom:12px; color:var(--ink); }
  .acc-muted { color:var(--muted); font-size:14px; line-height:1.6; }
  .acc-center { text-align:center; padding:48px 0; color:var(--muted); font-size:15px; }
  .acc-link-grid { display:grid; grid-template-columns:repeat(2, 1fr); gap:12px; }
  .acc-link-card { display:block; background:var(--c-f9f7ff); border:1px solid var(--line); border-radius:12px; padding:20px; text-decoration:none; color:var(--ink); font-family:var(--font-display); font-weight:700; font-size:15px; transition:all 0.2s; }
  .acc-link-card:hover { border-color:var(--brand-ink); color:var(--brand-ink); transform:translateY(-1px); }
  .acc-label { display:block; font-size:11px; letter-spacing:2px; text-transform:uppercase; color:var(--muted); margin-bottom:6px; font-weight:600; }
  .acc-input { width:100%; background:var(--bg); border:1px solid var(--line); border-radius:12px; padding:13px 16px; color:var(--ink); font-family:var(--font-body); font-size:15px; outline:none; transition:all 0.2s; }
  .acc-input::placeholder { color:var(--muted-3); }
  .acc-input:focus { border-color:var(--brand-ink); box-shadow:0 0 0 3px rgba(var(--brand-rgb), 0.1); }
  .acc-field { margin-bottom:14px; }
  .acc-row2 { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  .acc-btn { background:var(--brand); color:var(--inverse-fg); border:none; padding:13px 28px; border-radius:50px; font-size:14px; font-weight:600; cursor:pointer; transition:all 0.2s; white-space:nowrap; font-family:var(--font-body); }
  .acc-btn:hover { background:var(--brand-dark); transform:translateY(-1px); }
  .acc-btn:disabled { background:var(--c-a78bca); cursor:not-allowed; transform:none; }
  .acc-btn.small { padding:8px 16px; font-size:12px; }
  .acc-btn.ghost { background:var(--bg); color:var(--brand-ink); border:1px solid var(--brand); }
  .acc-btn.ghost:hover { background:var(--c-f9f7ff); }
  .acc-btn.danger { background:var(--danger); }
  .acc-btn.danger:hover { background:var(--c-b91c1c); }
  .acc-btn.danger:disabled { background:var(--c-f3a5a5); }
  .acc-btn.block { width:100%; }
  .acc-error { color:var(--danger); font-size:14px; margin-top:12px; line-height:1.5; }
  .acc-ok { color:var(--c-166534); font-size:14px; margin-top:12px; line-height:1.5; }
  .acc-actions { display:flex; gap:8px; flex-wrap:wrap; margin-top:14px; }
  .acc-badge { padding:6px 14px; border-radius:30px; font-size:11px; font-weight:700; letter-spacing:1px; text-transform:uppercase; display:inline-block; }
  .acc-badge.pending { background:var(--c-fef3c7); border:1px solid rgba(var(--rgb-extra-4), 0.3); color:var(--c-92400e); }
  .acc-badge.confirmed { background:var(--brand-100); border:1px solid rgba(var(--brand-rgb), 0.3); color:var(--brand-ink); }
  .acc-badge.dispatched { background:var(--c-dbeafe); border:1px solid rgba(var(--rgb-extra-8), 0.3); color:var(--c-1e3a8a); }
  .acc-badge.delivered { background:var(--c-dcfce7); border:1px solid rgba(var(--rgb-extra-2), 0.3); color:var(--c-166534); }
  .acc-badge.cancelled { background:var(--c-fee2e2); border:1px solid rgba(var(--rgb-extra-3), 0.3); color:var(--danger); }
  .acc-badge.default { background:var(--brand-100); border:1px solid rgba(var(--brand-rgb), 0.3); color:var(--brand-ink); margin-left:8px; }
  .acc-list-row { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; }
  .acc-order-id { font-family:var(--font-display); font-size:17px; font-weight:700; color:var(--ink); text-decoration:none; }
  .acc-order-id:hover { color:var(--brand-ink); }
  .acc-price { color:var(--brand-ink); font-weight:700; font-family:var(--font-display); }
  .acc-item-row { display:flex; justify-content:space-between; align-items:center; padding:10px 0; border-bottom:1px solid var(--line-2); font-size:14px; }
  .acc-item-row:last-child { border:none; }
  .acc-total-row { display:flex; justify-content:space-between; padding:14px 0 0; border-top:2px solid var(--line); margin-top:6px; font-family:var(--font-display); font-weight:700; font-size:16px; }
  .acc-total-row span:last-child { color:var(--brand-ink); font-size:20px; }
  .acc-steps { display:flex; flex-direction:column; }
  .acc-step { display:flex; gap:16px; }
  .acc-step-left { display:flex; flex-direction:column; align-items:center; width:32px; flex-shrink:0; }
  .acc-dot { width:32px; height:32px; border-radius:50%; display:flex; align-items:center; justify-content:center; flex-shrink:0; font-size:14px; }
  .acc-dot.done { background:var(--brand); }
  .acc-dot.active { background:var(--c-f59e0b); }
  .acc-dot.inactive { background:var(--surface-1); border:2px solid var(--line); }
  .acc-line { width:2px; flex:1; min-height:20px; background:var(--line); margin:2px 0; }
  .acc-line.done { background:var(--brand); }
  .acc-step-content { padding:4px 0 22px; flex:1; }
  .acc-step-title { font-size:15px; font-weight:600; color:var(--ink); margin-bottom:4px; }
  .acc-step-title.inactive { color:var(--muted-4); }
  .acc-step-desc { font-size:13px; color:var(--muted); line-height:1.5; }
  .acc-info-row { display:flex; justify-content:space-between; gap:16px; padding:7px 0; border-bottom:1px solid var(--line-2); font-size:13px; }
  .acc-info-row:last-child { border:none; }
  .acc-info-row span:first-child { color:var(--muted); }
  .acc-info-row span:last-child { color:var(--ink); font-weight:500; text-align:right; }
  .acc-otp { letter-spacing:8px; text-align:center; font-size:22px; font-family:var(--font-display); }
  @media(max-width:600px){
    .acc-wrapper { padding-top:84px; }
    .acc-link-grid, .acc-row2 { grid-template-columns:1fr; }
    .acc-card { padding:20px; }
  }
`;

const TABS: { href: string; label: string; match: (p: string) => boolean }[] = [
  { href: "/account", label: "Overview", match: (p) => p === "/account" },
  { href: "/account/orders", label: "Orders", match: (p) => p.startsWith("/account/orders") },
  { href: "/account/addresses", label: "Addresses", match: (p) => p.startsWith("/account/addresses") },
  { href: "/account/wishlist", label: "Wishlist", match: (p) => p.startsWith("/account/wishlist") },
  { href: "/account/profile", label: "Profile", match: (p) => p.startsWith("/account/profile") },
];

type ShellState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "authed"; me: AccountMe };

/**
 * Shared frame for /account/* pages: Navbar, header, section tabs, footer.
 * With auth (default) it loads /api/account/me, redirects to /account/login on 401,
 * and renders children only once signed in. Pass auth={false} for the login page.
 */
export default function AccountShell({
  title,
  sub,
  tag = "Account",
  auth = true,
  children,
}: {
  title: string;
  sub?: string;
  tag?: string;
  auth?: boolean;
  children: ReactNode | ((me: AccountMe) => ReactNode);
}) {
  const router = useRouter();
  const [state, setState] = useState<ShellState>({ status: "loading" });
  const rawPath = usePathname() || "";
  const pathname = rawPath.replace(/\/+$/, "") || "/";
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!auth) return;
    let cancelled = false;
    accountFetch<{ customer: AccountMe }>("/api/account/me").then((r) => {
      if (cancelled) return;
      if (r.ok && r.data?.customer) {
        setState({ status: "authed", me: r.data.customer });
      } else if (r.status === 401) {
        router.replace("/account/login");
      } else {
        setState({ status: "error" });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [auth, router]);

  const logout = async () => {
    setSigningOut(true);
    await accountFetch("/api/account/logout", { method: "POST", body: {} });
    router.push("/account/login");
  };

  let body: ReactNode;
  if (!auth) {
    body = typeof children === "function" ? null : children;
  } else if (state.status === "authed") {
    body = typeof children === "function" ? children(state.me) : children;
  } else if (state.status === "error") {
    body = (
      <div className="acc-center">
        <p>{CUSTOMER_TEXTS.ACCOUNT_GENERIC_ERROR}</p>
        <p style={{ marginTop: 12 }}>
          <Link href="/account/login" style={{ color: "var(--brand-ink)" }}>
            {CUSTOMER_TEXTS.NAV_LOGIN}
          </Link>
        </p>
      </div>
    );
  } else {
    body = <div className="acc-center">Loading…</div>;
  }

  return (
    <>
      <style>{accountStyles}</style>
      <Navbar cta="shop" shopHref="/" />
      <div className="acc-wrapper">
        <div className="acc-header">
          <div className="acc-tag">✦ {tag}</div>
          <h1 className="acc-title">{title}</h1>
          {sub ? <p className="acc-sub">{sub}</p> : null}
        </div>

        {auth && state.status === "authed" ? (
          <nav className="acc-tabs" aria-label="Account">
            {TABS.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                className={`acc-tab${t.match(pathname) ? " active" : ""}`}
              >
                {t.label}
              </Link>
            ))}
            <button type="button" className="acc-tab" onClick={logout} disabled={signingOut}>
              {CUSTOMER_TEXTS.ACCOUNT_LOGOUT}
            </button>
          </nav>
        ) : null}

        <div className="acc-content">{body}</div>
        <SiteFooter />
      </div>
    </>
  );
}
