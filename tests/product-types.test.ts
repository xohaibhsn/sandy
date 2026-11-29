/**
 * PRODUCT-TYPES-01 unit tests: truth table, legacy isShippableItem, packing slip,
 * SA/internal keys for digital_cod_enabled.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { installTsResolveHook } from "./orders-test-support.mjs";

installTsResolveHook();

const {
  PRODUCT_TYPES,
  PRODUCT_TYPE_DEFAULT,
  addressRequired,
  cartTypeSummary,
  codAllowedForTypes,
  defaultsForType,
  isValidProductType,
  normalizeProductType,
  parseDigitalCodEnabled,
} = await import("../lib/productTypes.ts");

const { isShippableItem } = await import("../lib/shipping.ts");
const { buildInvoiceHtml, buildPackingSlipHtml, ORDER_TOOLS_DEFAULTS } =
  await import("../lib/orderDocuments.ts");
const { SUPER_ADMIN_ONLY_SITE_CONTENT_KEYS } = await import("../lib/adminPermissions.ts");
const {
  INTERNAL_SITE_CONTENT_KEYS,
  isInternalSiteContentKey,
} = await import("../lib/siteContentVisibility.ts");
const {
  isOrderProtectionContentKey,
  validateOrderProtectionSetting,
} = await import("../lib/orderProtectionSettings.ts");

describe("normalizeProductType / isValidProductType", () => {
  it("defaults unknown / empty / null to physical", () => {
    assert.equal(normalizeProductType(undefined), PRODUCT_TYPE_DEFAULT);
    assert.equal(normalizeProductType(null), "physical");
    assert.equal(normalizeProductType(""), "physical");
    assert.equal(normalizeProductType("PHYSICAL"), "physical");
    assert.equal(normalizeProductType("widget"), "physical");
  });
  it("accepts only the three allow-listed types", () => {
    for (const t of PRODUCT_TYPES) {
      assert.equal(isValidProductType(t), true);
      assert.equal(normalizeProductType(t), t);
    }
    assert.equal(isValidProductType("Physical"), false);
    assert.equal(isValidProductType(1), false);
  });
});

describe("defaultsForType", () => {
  it("digital/service: no shipping, no inventory tracking", () => {
    assert.deepEqual(defaultsForType("digital"), { requires_shipping: 0, track_inventory: 0 });
    assert.deepEqual(defaultsForType("service"), { requires_shipping: 0, track_inventory: 0 });
  });
  it("physical: ships + tracks", () => {
    assert.deepEqual(defaultsForType("physical"), { requires_shipping: 1, track_inventory: 1 });
  });
});

describe("cartTypeSummary / addressRequired / codAllowedForTypes truth table", () => {
  const phys = { product_type: "physical" };
  const dig = { product_type: "digital" };
  const svc = { product_type: "service" };

  it("empty cart", () => {
    const s = cartTypeSummary([]);
    assert.deepEqual(s, {
      allDigital: false,
      anyDigital: false,
      anyPhysical: false,
      anyService: false,
    });
    assert.equal(addressRequired(s, false), true);
    assert.equal(addressRequired(s, true), false);
    assert.equal(codAllowedForTypes(s, false), true);
  });

  it("all physical", () => {
    const s = cartTypeSummary([phys, phys]);
    assert.equal(s.allDigital, false);
    assert.equal(s.anyPhysical, true);
    assert.equal(addressRequired(s, false), true);
    assert.equal(codAllowedForTypes(s, false), true);
  });

  it("all digital → no street; COD blocked unless toggle on", () => {
    const s = cartTypeSummary([dig, dig]);
    assert.equal(s.allDigital, true);
    assert.equal(s.anyDigital, true);
    assert.equal(addressRequired(s, false), false);
    assert.equal(addressRequired(s, true), false);
    assert.equal(codAllowedForTypes(s, false), false);
    assert.equal(codAllowedForTypes(s, true), true);
  });

  it("mixed digital + physical → street required; COD blocked unless toggle", () => {
    const s = cartTypeSummary([dig, phys]);
    assert.equal(s.allDigital, false);
    assert.equal(s.anyDigital, true);
    assert.equal(s.anyPhysical, true);
    assert.equal(addressRequired(s, false), true);
    assert.equal(codAllowedForTypes(s, false), false);
    assert.equal(codAllowedForTypes(s, true), true);
  });

  it("service alone is not allDigital; street required; COD ok", () => {
    const s = cartTypeSummary([svc]);
    assert.equal(s.allDigital, false);
    assert.equal(s.anyService, true);
    assert.equal(addressRequired(s, false), true);
    assert.equal(codAllowedForTypes(s, false), true);
  });

  it("digital + service is not allDigital", () => {
    const s = cartTypeSummary([dig, svc]);
    assert.equal(s.allDigital, false);
    assert.equal(s.anyDigital, true);
    assert.equal(s.anyService, true);
    assert.equal(addressRequired(s, false), true);
  });

  it("missing product_type treated as physical", () => {
    const s = cartTypeSummary([{}]);
    assert.equal(s.anyPhysical, true);
    assert.equal(s.allDigital, false);
  });
});

describe("parseDigitalCodEnabled", () => {
  it("only exact '1' is on; absent is off", () => {
    assert.equal(parseDigitalCodEnabled(null), false);
    assert.equal(parseDigitalCodEnabled({}), false);
    assert.equal(parseDigitalCodEnabled({ digital_cod_enabled: "0" }), false);
    assert.equal(parseDigitalCodEnabled({ digital_cod_enabled: "1" }), true);
    assert.equal(parseDigitalCodEnabled({ digital_cod_enabled: " true " }), false);
  });
});

describe("isShippableItem legacy digital marker still works", () => {
  it("stock Digital + track_inventory 0 never ships even with requires_shipping 1", () => {
    assert.equal(
      isShippableItem({ requires_shipping: 1, stock: "Digital", track_inventory: 0 }),
      false
    );
  });
  it("requires_shipping 0 (digital/service default) never ships", () => {
    assert.equal(
      isShippableItem({ requires_shipping: 0, stock: "In Stock", track_inventory: 0 }),
      false
    );
  });
});

describe("packing slip physical-only + invoice all lines", () => {
  const settings = { ...ORDER_TOOLS_DEFAULTS, invoice_business_name: "S&Y" };
  const order = {
    order_id: "ORD-PT-1",
    customer_name: "Ali",
    customer_phone: "03001234567",
    delivery_address: "Street 1",
    city: "Lahore",
    payment_method: "cod",
    total: 1500,
    items: [
      { product_name: "Case", quantity: 1, price: 500, line_total: 500, product_type: "physical" },
      { product_name: "E-book", quantity: 1, price: 500, line_total: 500, product_type: "digital" },
      { product_name: "Install", quantity: 1, price: 500, line_total: 500, product_type: "service" },
    ],
  };

  it("packing slip lists only physical and notes omitted count", () => {
    const html = buildPackingSlipHtml(order, settings);
    assert.match(html, /Case/);
    assert.doesNotMatch(html, /E-book/);
    assert.doesNotMatch(html, /Install/);
    assert.match(html, /2 non-shipping item\(s\) not included/);
    assert.match(html, /data-non-shipping-note="1"/);
  });

  it("invoice still lists every line", () => {
    const html = buildInvoiceHtml(order, settings);
    assert.match(html, /Case/);
    assert.match(html, /E-book/);
    assert.match(html, /Install/);
  });

  it("all-physical packing slip has no omitted note", () => {
    const html = buildPackingSlipHtml(
      { ...order, items: [{ product_name: "Case", quantity: 1, product_type: "physical" }] },
      settings
    );
    assert.doesNotMatch(html, /non-shipping/);
  });
});

describe("digital_cod_enabled SA / INTERNAL / order-protection validation", () => {
  it("listed in SUPER_ADMIN_ONLY and INTERNAL", () => {
    assert.equal(SUPER_ADMIN_ONLY_SITE_CONTENT_KEYS.has("digital_cod_enabled"), true);
    assert.equal(isInternalSiteContentKey("digital_cod_enabled"), true);
    assert.ok(INTERNAL_SITE_CONTENT_KEYS.includes("digital_cod_enabled"));
  });

  it("is an order-protection key with 0|1 validation", () => {
    assert.equal(isOrderProtectionContentKey("digital_cod_enabled"), true);
    assert.deepEqual(validateOrderProtectionSetting("digital_cod_enabled", "1"), {
      ok: true,
      value: "1",
    });
    assert.deepEqual(validateOrderProtectionSetting("digital_cod_enabled", "0"), {
      ok: true,
      value: "0",
    });
    assert.equal(validateOrderProtectionSetting("digital_cod_enabled", "yes").ok, false);
  });
});
