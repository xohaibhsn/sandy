"use client";

import { useEffect, useState } from "react";
import {
  PRODUCT_TYPES,
  PRODUCT_TYPE_DEFAULT,
  type ProductType,
  normalizeProductType,
} from "@/lib/productTypes";

const TYPE_HELP: Record<ProductType, string> = {
  physical: "Ships to the customer. Delivery charge and address apply as today.",
  digital: "No courier. Delivered by WhatsApp or email after payment. No delivery charge.",
  service: "No courier. Address is the service location. No delivery charge.",
};

/**
 * Admin modal muted hint colour — same as OrderDetailDrawer.tsx:159 field labels
 * (and AdminGlobalSearch / ActivityLogPanel hints). #888 fails WCAG 4.5 on white;
 * #666 is the existing modal muted that clears ≥ 4.5.
 */
export const PRODUCT_TYPE_HINT_COLOR = "#666";

type SchemaState = "loading" | "ready" | "missing";

/**
 * Admin product form: Physical / Digital / Service selector (PRODUCT-TYPES-01).
 * Fetches GET /api/admin-products?meta=1 on every mount (each modal open) so the
 * schema flag is fresh (F89). Shows a readable note when migration 0013 is absent.
 */
export default function ProductTypeField({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: ProductType) => void;
}) {
  const current = normalizeProductType(value || PRODUCT_TYPE_DEFAULT);
  const [schema, setSchema] = useState<SchemaState>("loading");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin-products?meta=1", { credentials: "same-origin" });
        if (!res.ok) {
          if (!cancelled) setSchema("missing");
          return;
        }
        const data = (await res.json()) as { product_type_ready?: unknown };
        if (!cancelled) {
          setSchema(data?.product_type_ready === true ? "ready" : "missing");
        }
      } catch {
        if (!cancelled) setSchema("missing");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (schema === "loading") {
    return (
      <div className="modal-field" data-product-type-field="1" data-schema-ready="loading">
        <label>Product type</label>
        <small style={{ display: "block", fontSize: 12, color: PRODUCT_TYPE_HINT_COLOR, lineHeight: 1.5 }}>
          Checking schema…
        </small>
      </div>
    );
  }

  if (schema === "missing") {
    return (
      <div className="modal-field" data-product-type-field="1" data-schema-ready="0">
        <label>Product type</label>
        <small style={{ display: "block", fontSize: 12, color: PRODUCT_TYPE_HINT_COLOR, lineHeight: 1.5 }}>
          Run migration 0013 to enable product types
        </small>
      </div>
    );
  }

  return (
    <div className="modal-field" data-product-type-field="1" data-schema-ready="1">
      <label htmlFor="product-type-select">Product type</label>
      <select
        id="product-type-select"
        value={current}
        onChange={(e) => onChange(normalizeProductType(e.target.value))}
      >
        {PRODUCT_TYPES.map((t) => (
          <option key={t} value={t}>
            {t === "physical" ? "Physical" : t === "digital" ? "Digital" : "Service"}
          </option>
        ))}
      </select>
      <small style={{ display: "block", fontSize: 12, color: PRODUCT_TYPE_HINT_COLOR, marginTop: 6, lineHeight: 1.5 }}>
        {TYPE_HELP[current]}
      </small>
      {current !== "physical" ? (
        <small data-no-delivery-charge="1" style={{ display: "block", fontSize: 12, color: PRODUCT_TYPE_HINT_COLOR, marginTop: 4 }}>
          No delivery charge
        </small>
      ) : null}
    </div>
  );
}
