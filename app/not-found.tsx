import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Page Not Found — S&Y",
};

export default function NotFound() {
  return (
    <>
      <style>{`
*,*::before,*::after{margin:0;padding:0;box-sizing:border-box;}
        body{background:var(--bg);color:var(--ink);font-family:var(--font-body);}
        nav{position:fixed;top:0;left:0;right:0;z-index:100;padding:18px 60px;display:flex;align-items:center;justify-content:space-between;background:var(--bg);border-bottom:1px solid var(--line);box-shadow:0 1px 4px rgba(var(--black-rgb), 0.06);}
        .nav-logo{font-family:var(--font-display);font-size:20px;font-weight:800;color:var(--ink);text-decoration:none;letter-spacing:2px;}
        .wrap{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:100px 24px 60px;text-align:center;background:var(--bg);}
        .content{max-width:560px;}
        .code{font-family:var(--font-display);font-size:clamp(80px,15vw,140px);font-weight:800;line-height:1;color:var(--brand-ink);margin-bottom:8px;}
        .icon{font-size:48px;margin-bottom:20px;display:block;}
        .title{font-family:var(--font-display);font-size:clamp(20px,3vw,28px);font-weight:700;color:var(--ink);margin-bottom:14px;}
        .sub{color:var(--text-4);font-size:15px;line-height:1.7;margin-bottom:40px;}
        .btns{display:flex;gap:16px;justify-content:center;flex-wrap:wrap;}
        .btn-primary{background:var(--brand);color:var(--on-brand);padding:14px 32px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;transition:all 0.2s;}
        .btn-primary:hover{background:var(--brand-dark);transform:translateY(-1px);box-shadow:0 4px 12px rgba(var(--brand-rgb), 0.3);}
        .btn-secondary{background:transparent;color:var(--ink);padding:14px 32px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:500;border:2px solid var(--line);transition:all 0.2s;}
        .btn-secondary:hover{border-color:var(--brand-ink);color:var(--brand-ink);}
        .links{display:flex;gap:24px;justify-content:center;flex-wrap:wrap;margin-top:40px;border-top:1px solid var(--line);padding-top:32px;}
        .links a{color:var(--muted);text-decoration:none;font-size:13px;transition:color 0.2s;}
        .links a:hover{color:var(--brand-ink);}
        @media(max-width:600px){nav{padding:16px 24px;}}
      `}</style>

      <Navbar cta="none" />

      <div className="wrap">
        <div className="content">
          <div className="code">404</div>
          <span className="icon">🔍</span>
          <h1 className="title">Page Not Found</h1>
          <p className="sub">
            Oops! The page you&apos;re looking for doesn&apos;t exist or has been moved.
            Let&apos;s get you back on track.
          </p>
          <div className="btns">
            <Link href="/" className="btn-primary">Go Home</Link>
            <Link href="/products" className="btn-secondary">Browse Products</Link>
          </div>
          <div className="links">
            <a href="/order-tracking">Track Order</a>
            <a href="/contact">Contact Us</a>
            <a href="/faq">FAQ</a>
            <Link href="/blog">Blog</Link>
          </div>
        </div>
      </div>
    </>
  );
}
