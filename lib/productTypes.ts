/**
 * Product types (PRODUCT-TYPES-01 / migration 0013): physical | digital | service.
 * Schema-safe: when columns are missing, every product is treated as physical and
 * order_items.product_type is not written. Probe cached like lib/shippingSchema.ts.
 */
import type { RowDataPacket } from "mysql2";

export const PRODUCT_TYPES = ["physical", "digital", "service"] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export const PRODUCT_TYPE_DEFAULT: ProductType = "physical";

export const CMS_PRODUCT_TYPE_DEFAULTS = {
  product_type_digital_label: "Digital",
  product_type_service_label: "Service",
  pdp_digital_note:
    "Delivered by WhatsApp or email after your payment is confirmed.",
  pdp_service_note: "After you order, we will contact you to confirm the date and time.",
  cart_digital_note: "No delivery address needed for digital items.",
} as const;

type Queryable = {
  query: <T = RowDataPacket[]>(
    sql: string,
    params?: unknown[]
  ) => Promise<[T, unknown]>;
};

type ProbeState = { present: boolean | null; lastNegativeAt: number };

const NEGATIVE_RECHECK_MS = 30_000;

const productTypeColsState: ProbeState = { present: null, lastNegativeAt: 0 };
const orderItemTypeColsState: ProbeState = { present: null, lastNegativeAt: 0 };

/** Test-only: clear product-type schema probes. */
export function resetProductTypeSchemaCache(): void {
  productTypeColsState.present = null;
  productTypeColsState.lastNegativeAt = 0;
  orderItemTypeColsState.present = null;
  orderItemTypeColsState.lastNegativeAt = 0;
}

async function cachedProbe(
  state: ProbeState,
  run: () => Promise<boolean>
): Promise<boolean> {
  if (state.present === true) return true;

  const now = Date.now();
  if (state.present === false && now - state.lastNegativeAt < NEGATIVE_RECHECK_MS) {
    return false;
  }

  try {
    const found = await run();
    if (found) {
      state.present = true;
      return true;
    }
    state.present = false;
    state.lastNegativeAt = now;
    return false;
  } catch {
    state.present = false;
    state.lastNegativeAt = now;
    return false;
  }
}

async function columnsExist(
  db: Queryable,
  table: string,
  columns: readonly string[]
): Promise<boolean> {
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
       AND COLUMN_NAME IN (${columns.map(() => "?").join(",")})`,
    [table, ...columns]
  );
  if (!Array.isArray(rows)) return false;
  const found = new Set(
    rows.map((r) => String(r.COLUMN_NAME ?? r.column_name ?? ""))
  );
  return columns.every((c) => found.has(c));
}

/** products.product_type exists. */
export function hasProductTypeColumn(db: Queryable): Promise<boolean> {
  return cachedProbe(productTypeColsState, () =>
    columnsExist(db, "products", ["product_type"])
  );
}

/** order_items.product_type exists. */
export function hasOrderItemProductTypeColumn(db: Queryable): Promise<boolean> {
  return cachedProbe(orderItemTypeColsState, () =>
    columnsExist(db, "order_items", ["product_type"])
  );
}

/** Both products + order_items product_type columns exist. */
export async function hasProductTypeColumns(db: Queryable): Promise<boolean> {
  if (!(await hasProductTypeColumn(db))) return false;
  return hasOrderItemProductTypeColumn(db);
}

export function isValidProductType(raw: unknown): raw is ProductType {
  return typeof raw === "string" && (PRODUCT_TYPES as readonly string[]).includes(raw);
}

/** Unknown / NULL / missing → physical. */
export function normalizeProductType(raw: unknown): ProductType {
  if (raw === null || raw === undefined || raw === "") return PRODUCT_TYPE_DEFAULT;
  const s = String(raw).trim().toLowerCase();
  if ((PRODUCT_TYPES as readonly string[]).includes(s)) return s as ProductType;
  return PRODUCT_TYPE_DEFAULT;
}

/**
 * Defaults applied when creating / switching type.
 * - digital / service: requires_shipping = 0; new-product track_inventory default = 0
 * - physical: requires_shipping = 1; track_inventory default = 1
 */
export function defaultsForType(type: ProductType): {
  requires_shipping: 0 | 1;
  track_inventory: 0 | 1;
} {
  if (type === "digital" || type === "service") {
    return { requires_shipping: 0, track_inventory: 0 };
  }
  return { requires_shipping: 1, track_inventory: 1 };
}

export type CartTypeSummary = {
  allDigital: boolean;
  anyDigital: boolean;
  anyPhysical: boolean;
  anyService: boolean;
};

export function cartTypeSummary(
  lines: ReadonlyArray<{ product_type?: unknown }>
): CartTypeSummary {
  if (!lines.length) {
    return {
      allDigital: false,
      anyDigital: false,
      anyPhysical: false,
      anyService: false,
    };
  }
  let anyDigital = false;
  let anyPhysical = false;
  let anyService = false;
  for (const line of lines) {
    const t = normalizeProductType(line.product_type);
    if (t === "digital") anyDigital = true;
    else if (t === "service") anyService = true;
    else anyPhysical = true;
  }
  return {
    allDigital: anyDigital && !anyPhysical && !anyService,
    anyDigital,
    anyPhysical,
    anyService,
  };
}

/** Street address required unless pickup or every line is digital. */
export function addressRequired(
  summary: CartTypeSummary,
  isPickup: boolean
): boolean {
  if (isPickup) return false;
  if (summary.allDigital) return false;
  return true;
}

/**
 * COD allowed for cart types when digitalCodEnabled is false only if no digital lines.
 * When toggle is on, type rule does not block COD (existing COD protection still applies).
 */
export function codAllowedForTypes(
  summary: CartTypeSummary,
  digitalCodEnabled: boolean
): boolean {
  if (!summary.anyDigital) return true;
  return digitalCodEnabled === true;
}

/** Read digital_cod_enabled from a site_content map (absent = off). */
export function parseDigitalCodEnabled(
  map: Record<string, string | undefined | null> | null | undefined
): boolean {
  if (!map) return false;
  return String(map.digital_cod_enabled ?? "").trim() === "1";
}
