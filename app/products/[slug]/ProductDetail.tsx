"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import xss from "xss";
import { fixContentLinkRels } from "@/lib/seoLinks";
import { useCart } from "../../lib/cartContext";
import Navbar from "@/components/Navbar";
import SmartImage from "@/components/SmartImage";
import { useContactConfig } from "@/hooks/useContactConfig";
import { formatPrice } from "@/lib/site";
import SiteFooter from "@/components/SiteFooter";
import WishlistButton from "@/components/WishlistButton";
import { cmsFill, cmsText, useSiteContent } from "@/hooks/useSiteContent";
import { getPublicAvailability } from "@/lib/inventoryAvailability";
import { CMS_PRODUCT_TYPE_DEFAULTS, normalizeProductType } from "@/lib/productTypes";

const xssOptions = {
  whiteList: {
    h1: [], h2: [], h3: [], h4: [],
    p: ["style", "class"],
    strong: [], em: [], u: [], s: [], b: [], i: [],
    ul: [], ol: [], li: [],
    blockquote: [],
    a: ["href", "target", "rel"],
    img: ["src", "alt", "width", "height", "class"],
    br: [], hr: [],
    span: ["style", "class"],
    div: ["style", "class"],
    pre: [], code: [],
  } as Record<string, string[]>,
  stripIgnoreTag: true,
};

interface Product {
  id: number; name: string; description: string;
  price: number; badge: string | null; image: string | null; category: string; stock: string;
  track_inventory?: number | string | null;
  stock_quantity?: number | string | null;
  product_type?: string | null;
  short_description: string | null; full_description: string | null;
  features: string | null; seo_title: string | null; og_image: string | null;
}

export default function ProductDetail({ slug, initialProduct, categorySlug = null }: { slug: string; initialProduct: Product | null; categorySlug?: string | null }) {
  const [product, setProduct] = useState<Product | null>(initialProduct);
  const [loading, setLoading] = useState(!initialProduct);
  const [, setAdded] = useState(false);
  const [hovering, setHovering] = useState(false);
  const { addToCart, removeFromCart, cart } = useCart();
  const contact = useContactConfig();
  const sc = useSiteContent();

  useEffect(() => {
    if (initialProduct) return;
    fetch(`/api/products?slug=${encodeURIComponent(slug)}`)
      .then(r => r.json())
      .then(data => { setProduct(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [slug, initialProduct]);

  const isInCart = product ? cart.some(i => i.id === product.id) : false;
  const availability = product ? getPublicAvailability(product) : null;
  const canPurchase = availability?.available === true;

  const handleAdd = () => {
    if (!product || isInCart || !canPurchase) return;
    addToCart({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      qty: 1,
      product_type: normalizeProductType(product.product_type),
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const productType = product ? normalizeProductType(product.product_type) : "physical";
  const typeNote =
    productType === "digital"
      ? cmsText(sc, "pdp_digital_note", CMS_PRODUCT_TYPE_DEFAULTS.pdp_digital_note)
      : productType === "service"
        ? cmsText(sc, "pdp_service_note", CMS_PRODUCT_TYPE_DEFAULTS.pdp_service_note)
        : null;
  const typeLabel =
    productType === "digital"
      ? cmsText(sc, "product_type_digital_label", CMS_PRODUCT_TYPE_DEFAULTS.product_type_digital_label)
      : productType === "service"
        ? cmsText(sc, "product_type_service_label", CMS_PRODUCT_TYPE_DEFAULTS.product_type_service_label)
        : null;

  const featureList = product?.features
    ? product.features.split('\n').map(f => f.trim()).filter(Boolean)
    : [];

  return (
    <>
      <style>{`
*,*::before,*::after{margin:0;padding:0;box-sizing:border-box;}
        body{background:var(--bg);color:var(--ink);font-family:var(--font-body);}
        nav{position:fixed;top:0;left:0;right:0;z-index:100;padding:18px 60px;display:flex;align-items:center;justify-content:space-between;background:var(--bg);border-bottom:1px solid var(--line);box-shadow:0 1px 4px rgba(var(--black-rgb), 0.06);}
        .nav-logo{font-family:var(--font-display);font-size:20px;font-weight:800;color:var(--ink);text-decoration:none;letter-spacing:2px;}
        .nav-links{display:flex;gap:36px;list-style:none;}
        .nav-links a{color:var(--ink);text-decoration:none;font-size:13px;font-weight:500;letter-spacing:1.5px;text-transform:uppercase;transition:color 0.2s;}
        .nav-links a:hover{color:var(--brand-ink);}
        .nav-cta{background:var(--brand) !important;color:var(--inverse-fg) !important;padding:10px 24px !important;border-radius:30px !important;font-weight:600 !important;}
        .nav-cta:hover{background:var(--brand-dark) !important;}
        .hamburger{display:none;flex-direction:column;gap:5px;cursor:pointer;background:none;border:none;padding:6px;z-index:101;}
        .hamburger span{display:block;width:25px;height:2px;background:var(--ink);border-radius:2px;}
        @media(max-width:768px){
          nav{padding:16px 24px;}
          .nav-links{display:none;}
          .nav-links.open{display:flex;flex-direction:column;position:fixed;top:0;left:0;width:100vw;height:100vh;background:var(--bg);align-items:center;justify-content:center;gap:28px;z-index:9999;margin:0;padding:0;}
          .nav-links.open a{color:var(--ink);font-size:18px;}
          .hamburger{display:flex;}
        }
        .back-link{color:var(--muted-warm);text-decoration:none;font-size:12px;letter-spacing:0.1em;text-transform:uppercase;display:inline-flex;align-items:center;gap:6px;margin-bottom:28px;transition:opacity 0.2s;}
        .back-link:hover{color:var(--ink);opacity:0.7;}
        .page-wrap{padding:110px 48px 80px;max-width:1180px;margin:0 auto;}
        .product-layout{display:grid;grid-template-columns:1.05fr 0.95fr;gap:64px;align-items:start;}
        .product-img-box{background:var(--surface-warm);border:none;border-radius:0;overflow:hidden;aspect-ratio:1;display:flex;align-items:center;justify-content:center;position:relative;}
        .product-img-box img{width:100%;height:100%;object-fit:cover;}
        .placeholder-img{font-size:80px;text-align:center;}
        .product-category{font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:var(--muted-warm);margin-bottom:12px;font-weight:600;}
        .product-name{font-family:var(--font-display);font-size:clamp(26px,3vw,40px);font-weight:700;letter-spacing:-0.03em;color:var(--ink);margin-bottom:12px;line-height:1.15;}
        .product-short-desc{color:var(--text-4);font-size:15px;line-height:1.8;margin-bottom:18px;}
        .product-description,.product-full-description{color:var(--text-3);font-size:15px;line-height:1.85;}
        .product-description p,.product-full-description p{margin:0 0 1rem;line-height:1.85;}
        .product-description ul,.product-full-description ul{list-style:disc;padding-left:1.5rem;margin:1rem 0;}
        .product-description ol,.product-full-description ol{list-style:decimal;padding-left:1.5rem;margin:1rem 0;}
        .product-description li,.product-full-description li{margin:0.4rem 0;color:var(--text-2);}
        .product-description h1,.product-full-description h1{font-family:var(--font-display);font-size:1.75rem;font-weight:700;color:var(--ink);margin:1.25rem 0 0.75rem;}
        .product-description h2,.product-full-description h2{font-family:var(--font-display);font-size:1.5rem;font-weight:700;color:var(--ink);margin:1.25rem 0 0.75rem;}
        .product-description h3,.product-full-description h3{font-family:var(--font-display);font-size:1.25rem;font-weight:600;color:var(--ink);margin:1rem 0 0.5rem;}
        .product-description a,.product-full-description a{color:var(--ink);text-decoration:underline;}
        .product-description strong,.product-full-description strong{font-weight:700;color:var(--ink);}
        .product-description blockquote,.product-full-description blockquote{border-left:3px solid var(--ink);padding:1rem 1.5rem;background:var(--surface-warm);margin:1.25rem 0;color:var(--text-3);font-style:italic;}
        .product-description img,.product-full-description img{max-width:100%;border-radius:0;margin:1.25rem 0;display:block;}
        .product-price{font-family:var(--font-display);font-size:28px;font-weight:600;color:var(--ink);-webkit-text-fill-color:var(--ink);margin:18px 0 22px;}
        .badge-tag{display:inline-block;background:var(--inverse-bg);color:var(--inverse-fg);font-size:11px;font-weight:600;padding:4px 10px;border-radius:0;letter-spacing:0.08em;margin-bottom:14px;}
        .add-btn{width:100%;background:var(--inverse-bg);color:var(--inverse-fg);border:none;padding:18px;border-radius:2px;font-size:13px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;cursor:pointer;transition:all 0.2s;}
        .add-btn:hover{background:var(--text-2);}
        .add-btn.added{background:var(--success);}
        .add-btn:disabled{background:var(--gray-400);cursor:not-allowed;opacity:0.85;}
        .add-btn:disabled:hover{background:var(--gray-400);}
        .meta-row{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:22px;}
        .meta-pill{background:var(--surface-warm);border:none;border-radius:0;padding:8px 12px;font-size:12px;letter-spacing:0.04em;color:var(--c-3f3a36);}
        .activation-note{background:transparent;border:none;border-top:1px solid var(--line-warm);border-radius:0;padding:14px 0;margin-bottom:18px;color:var(--muted-warm);font-size:14px;line-height:1.6;}
        .cart-link{display:block;text-align:center;margin-top:14px;color:var(--ink);font-size:12px;letter-spacing:0.1em;text-transform:uppercase;text-decoration:none;font-weight:600;}
        .cart-link:hover{opacity:0.6;}
        .loading-state{text-align:center;padding:120px 24px;color:var(--muted-2);font-size:18px;}
        .product-sections{max-width:1180px;margin:0 auto;padding:0 48px 80px;}
        .section-block{background:transparent;border:none;border-top:1px solid var(--line-warm);border-radius:0;padding:32px 0;margin-bottom:0;}
        .section-heading{font-family:var(--font-display);font-size:13px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:var(--ink);margin-bottom:16px;padding-bottom:0;border-bottom:none;}
        .feature-list{list-style:none;display:flex;flex-direction:column;gap:10px;}
        .feature-list li{display:flex;align-items:center;gap:12px;color:var(--text-3);font-size:15px;}
        .feature-list li::before{content:"✅";flex-shrink:0;}
        footer{background:var(--inverse-bg);padding:40px 60px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:16px;}
        .footer-logo{font-family:var(--font-display);font-size:16px;font-weight:800;color:var(--inverse-fg);}
        .footer-copy{font-size:12px;color:rgba(var(--white-rgb), 0.4);}
        .whatsapp-btn{position:fixed;bottom:30px;right:30px;z-index:999;width:58px;height:58px;border-radius:50%;background:linear-gradient(135deg,var(--wa),var(--wa-dark));display:flex;align-items:center;justify-content:center;box-shadow:0 4px 25px rgba(var(--wa-rgb), 0.5);text-decoration:none;font-size:26px;transition:all 0.3s;}
        .whatsapp-btn:hover{transform:scale(1.1);}
        @media(max-width:768px){.page-wrap{padding:90px 16px 40px;}.product-sections{padding:0 16px 60px;}.product-layout{grid-template-columns:1fr;gap:24px;}footer{padding:30px 24px;flex-direction:column;text-align:center;}}
      `}</style>

      <Navbar cartCount={cart.length} cta="cart" />

      <div className="page-wrap">
        {loading ? (
          <div className="loading-state">Loading product...</div>
        ) : !product ? (
          <div className="loading-state">
            Product not found. <Link href="/products" style={{color:"var(--ink)",textDecoration:"underline"}}>Browse all products</Link>
          </div>
        ) : (
          <>
            <Link href="/products" className="back-link">{cmsText(sc, "pdp_back", "← Back to Products")}</Link>
            <div className="product-layout">
              <div className="product-img-box">
                {product.image
                  ? <SmartImage
                      src={product.image}
                      alt={product.name}
                      fill
                      priority
                      fetchPriority="high"
                      sizes="(max-width: 768px) 100vw, 50vw"
                      style={{ objectFit: "cover" }}
                    />
                  : <div className="placeholder-img">📦</div>
                }
              </div>
              <div>
                {categorySlug ? (
                  <a className="product-category" href={`/category/${categorySlug}`} style={{ textDecoration: "none" }}>
                    {product.category}
                  </a>
                ) : (
                  <div className="product-category">{product.category}</div>
                )}
                {product.badge && <div className="badge-tag">{product.badge}</div>}
                {typeLabel ? <div className="badge-tag" data-product-type={productType}>{typeLabel}</div> : null}
                <h1 className="product-name">{product.name}</h1>
                {product.short_description && (
                  <div
                    className="product-description"
                    dangerouslySetInnerHTML={{
                      __html: fixContentLinkRels(xss(product.short_description, xssOptions)),
                    }}
                  />
                )}
                <div className="product-price">{formatPrice(product.price)}</div>
                <div className="meta-row">
                  <span className="meta-pill">{availability?.label ?? "Availability unavailable"}</span>
                  <span className="meta-pill">{cmsText(sc, "pdp_pill_cod", "Cash on Delivery")}</span>
                  <span className="meta-pill">{cmsText(sc, "pdp_pill_delivery", "Easy returns")}</span>
                  <span className="meta-pill">{cmsText(sc, "pdp_pill_region", "Pakistan-wide")}</span>
                </div>
                <div className="activation-note">
                  {cmsFill(cmsText(sc, "pdp_help", "We deliver across Pakistan. Need help? WhatsApp {phone}."), { phone: contact.phone })}
                </div>
                {typeNote ? (
                  <div className="activation-note" data-product-type-note={productType}>{typeNote}</div>
                ) : null}
                <button
                  className="add-btn"
                  disabled={!canPurchase && !isInCart}
                  style={{
                    background: !canPurchase && !isInCart
                      ? "var(--gray-400)"
                      : isInCart
                        ? (hovering ? "var(--danger)" : "var(--success)")
                        : "var(--inverse-bg)",
                    color: !canPurchase && !isInCart
                      ? undefined
                      : isInCart
                        ? undefined
                        : "var(--inverse-fg)",
                    cursor: !canPurchase && !isInCart
                      ? "not-allowed"
                      : isInCart && !hovering
                        ? "default"
                        : "pointer",
                    transform: "none",
                  }}
                  onMouseEnter={() => isInCart && setHovering(true)}
                  onMouseLeave={() => setHovering(false)}
                  onClick={() => {
                    if (isInCart) {
                      removeFromCart(product!.id);
                      return;
                    }
                    handleAdd();
                  }}
                >
                  {!canPurchase && !isInCart
                    ? (availability?.label === "Out of stock" ? "Out of stock" : "Unavailable")
                    : isInCart
                      ? (hovering ? cmsText(sc, "pdp_remove", "Remove from cart") : cmsText(sc, "pdp_added", "Added to cart"))
                      : cmsText(sc, "pdp_add", "Add to cart")}
                </button>
                <WishlistButton productId={product.id} />
                <a href="/cart" className="cart-link">{cmsText(sc, "pdp_view_cart", "View Cart & Checkout →")}</a>
              </div>
            </div>
          </>
        )}
      </div>

      {product && (product.full_description || featureList.length > 0) && (
        <div className="product-sections">
          {product.full_description && (
            <div className="section-block">
              <div className="section-heading">{cmsText(sc, "pdp_about", "About This Product")}</div>
              <div
                className="product-full-description"
                dangerouslySetInnerHTML={{
                  __html: fixContentLinkRels(xss(product.full_description, xssOptions)),
                }}
              />
            </div>
          )}
          {featureList.length > 0 && (
            <div className="section-block">
              <div className="section-heading">{cmsText(sc, "pdp_included", "What's Included")}</div>
              <ul className="feature-list">
                {featureList.map((f, i) => (
                  <li key={i}>{f.replace(/^[✅✔️•\-*]\s*/,'')}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <SiteFooter />

    </>
  );
}
