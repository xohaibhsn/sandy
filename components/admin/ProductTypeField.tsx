"use client";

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
 * Admin product form: Physical / Digital / Service selector (PRODUCT-TYPES-01).
 * When migration 0013 is not applied, shows a read-only note instead of the select.
 */
export default function ProductTypeField({
  value,
  onChange,
  schemaReady = true,
}: {
  value: string;
  onChange: (next: ProductType) => void;
  /** False until products.product_type exists (migration 0013). */
  schemaReady?: boolean;
}) {
  const current = normalizeProductType(value || PRODUCT_TYPE_DEFAULT);

  if (!schemaReady) {
    return (
      <div className="modal-field" data-product-type-field="1" data-schema-ready="0">
        <label>Product type</label>
        <small style={{ display: "block", fontSize: 12, color: "rgba(255,255,255,0.55)", lineHeight: 1.5 }}>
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
      <small style={{ display: "block", fontSize: 12, color: "rgba(255,255,255,0.45)", marginTop: 6, lineHeight: 1.5 }}>
        {TYPE_HELP[current]}
      </small>
      {current !== "physical" ? (
        <small data-no-delivery-charge="1" style={{ display: "block", fontSize: 12, color: "rgba(255,255,255,0.55)", marginTop: 4 }}>
          No delivery charge
        </small>
      ) : null}
    </div>
  );
}
