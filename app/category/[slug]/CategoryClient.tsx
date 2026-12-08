"use client";

import { useState } from "react";
import Navbar from "@/components/Navbar";
import SiteFooter from "@/components/SiteFooter";
import SmartImage from "@/components/SmartImage";
import { useCart } from "../../lib/cartContext";
import { formatPrice } from "@/lib/site";
import { getPublicAvailability } from "@/lib/inventoryAvailability";
import { CMS_PRODUCT_TYPE_DEFAULTS, normalizeProductType } from "@/lib/productTypes";

type Category = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
};

type Product = {
  id: number;
  name: string;
  slug?: string | null;
  price: number;
  image: string | null;
  category: string;
  short_description?: string | null;
  description?: string | null;
  badge?: string | null;
  track_inventory?: number | string | null;
  stock_quantity?: number | string | null;
  product_type?: string | null;
};

function productHref(p: Product): string {
  return `/products/${p.slug || p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

export default function CategoryClient({
  category,
  initialProducts,
}: {
  category: Category;
  initialProducts: Product[];
}) {
  const products = initialProducts;
  const { addToCart, cart } = useCart();
  const [added, setAdded] = useState<number | null>(null);

  return (
    <>
      <style>{`
        .cat-page { padding-top: 100px; min-height: 100vh; background: var(--bg); }
        .cat-header { max-width: 1200px; margin: 0 auto; padding: 40px 48px 24px; }
        .cat-tag { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--muted-warm); margin-bottom: 8px; }
        .cat-title { font-family: var(--font-display), Georgia, serif; font-size: clamp(1.6rem, 3vw, 2.4rem); font-weight: 800; color: var(--ink); margin: 0 0 10px; }
        .cat-desc { color: var(--text-4); font-size: 15px; max-width: 640px; line-height: 1.6; }
        .cat-grid { max-width: 1200px; margin: 0 auto; padding: 12px 48px 80px; display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 22px; }
        .product-card { background:var(--bg); border:none; border-radius:0; overflow:hidden; transition:opacity 0.3s; position:relative; box-shadow:none; min-width:0; cursor:pointer; }
        .product-card:hover { opacity:0.88; }
        .product-image { width:100%; aspect-ratio:1/1; background:var(--surface-warm); display:flex; align-items:center; justify-content:center; position:relative; overflow:hidden; }
        .product-image img { width:100%; height:100%; object-fit:cover; }
        .product-badge { position:absolute; top:12px; left:12px; background:var(--ink); color:var(--inverse-fg); font-size:10px; letter-spacing:0.1em; text-transform:uppercase; padding:4px 8px; }
        .product-info { padding: 14px 4px 8px; }
        .product-name { font-weight:700; font-size:15px; color:var(--ink); margin-bottom:6px; }
        .product-short { font-size:13px; color:var(--muted); line-height:1.5; margin-bottom:10px; }
        .product-availability { font-size:11px; letter-spacing:0.06em; text-transform:uppercase; color:var(--muted-warm); margin-bottom:10px; }
        .product-footer { display:flex; align-items:center; justify-content:space-between; gap:12px; }
        .product-price { color:var(--ink); font-weight:700; font-size:14px; }
        .add-btn { background:var(--ink); color:var(--inverse-fg); border:none; padding:8px 12px; font-size:11px; letter-spacing:0.08em; text-transform:uppercase; cursor:pointer; }
        .add-btn:disabled { background:var(--gray-400); cursor:not-allowed; opacity:0.85; }
        .cat-empty { grid-column: 1 / -1; color: var(--muted); padding: 40px 0; font-size: 15px; line-height: 1.6; }
        @media (max-width: 768px) {
          .cat-header, .cat-grid { padding-left: 24px; padding-right: 24px; }
        }
      `}</style>
      <Navbar cartCount={cart.length} cta="cart" />
      <div className="cat-page">
        <div className="cat-header">
          <div className="cat-tag">Shop</div>
          <h1 className="cat-title">{category.name}</h1>
          {category.description ? (
            <p className="cat-desc">{category.description}</p>
          ) : null}
        </div>
        <div className="cat-grid">
          {products.length === 0 ? (
            <div className="cat-empty">
              No products are currently available in this category.
            </div>
          ) : (
            products.map((p) => (
              <div
                className="product-card"
                key={p.id}
                onClick={() => {
                  window.location.href = productHref(p);
                }}
              >
                <div className="product-image">
                  {p.badge ? <div className="product-badge">{p.badge}</div> : null}
                  {(() => {
                    const t = normalizeProductType(p.product_type);
                    if (t === "physical") return null;
                    const label = t === "digital"
                      ? CMS_PRODUCT_TYPE_DEFAULTS.product_type_digital_label
                      : CMS_PRODUCT_TYPE_DEFAULTS.product_type_service_label;
                    return (
                      <div className="product-badge" data-product-type={t} style={{ top: p.badge ? 40 : 12 }}>
                        {label}
                      </div>
                    );
                  })()}
                  {p.image ? (
                    <SmartImage
                      src={p.image}
                      alt={p.name}
                      fill
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                      style={{ objectFit: "cover" }}
                    />
                  ) : (
                    <div style={{ fontSize: 48, color: "var(--line-3)" }}>📦</div>
                  )}
                </div>
                <div className="product-info">
                  <div className="product-name">{p.name}</div>
                  {p.short_description ? (
                    <div className="product-short">{p.short_description}</div>
                  ) : null}
                  {(() => {
                    const availability = getPublicAvailability(p);
                    const canPurchase = availability.available;
                    return (
                      <>
                        <div className="product-availability">{availability.label}</div>
                        <div className="product-footer">
                          <div className="product-price">{formatPrice(p.price)}</div>
                          <button
                            type="button"
                            className="add-btn"
                            disabled={!canPurchase}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!canPurchase) return;
                              addToCart({
                                id: p.id,
                                name: p.name,
                                price: Number(p.price),
                                qty: 1,
                                product_type: normalizeProductType(p.product_type),
                              });
                              setAdded(p.id);
                              setTimeout(() => setAdded(null), 1200);
                            }}
                          >
                            {!canPurchase
                              ? (availability.label === "Out of stock" ? "Out of stock" : "Unavailable")
                              : added === p.id
                                ? "Added"
                                : "Add to cart"}
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
