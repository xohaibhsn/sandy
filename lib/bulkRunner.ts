/** Sequential bulk runner: one save at a time, stop on first error. */

export type BulkItemResult<T> =
  | { ok: true; item: T; index: number }
  | { ok: false; item: T; index: number; error: string };

export type BulkRunProgress = {
  done: number;
  total: number;
  currentIndex: number;
};

export type BulkRunResult<T> = {
  completed: BulkItemResult<T>[];
  failed: BulkItemResult<T> | null;
  stoppedEarly: boolean;
};

/**
 * Run `saveFn` for each item sequentially (max 1 in flight).
 * Stops on the first failure and reports which item failed.
 */
export async function runBulkSequential<T>(
  items: T[],
  saveFn: (item: T, index: number) => Promise<{ ok: boolean; error?: string }>,
  opts?: {
    onProgress?: (p: BulkRunProgress) => void;
  }
): Promise<BulkRunResult<T>> {
  const completed: BulkItemResult<T>[] = [];
  let failed: BulkItemResult<T> | null = null;
  const total = items.length;

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    opts?.onProgress?.({ done: i, total, currentIndex: i });
    let res: { ok: boolean; error?: string };
    try {
      res = await saveFn(item, i);
    } catch (e) {
      res = { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
    if (!res.ok) {
      failed = {
        ok: false,
        item,
        index: i,
        error: res.error || "Save failed",
      };
      opts?.onProgress?.({ done: i, total, currentIndex: i });
      return { completed, failed, stoppedEarly: true };
    }
    completed.push({ ok: true, item, index: i });
    opts?.onProgress?.({ done: i + 1, total, currentIndex: i });
  }

  return { completed, failed: null, stoppedEarly: false };
}

/** Build product PUT payload from a list row with only `active` overridden. */
export function productBulkPayload(
  row: Record<string, unknown>,
  active: 0 | 1
): Record<string, unknown> {
  const trackInventory =
    row.track_inventory === 0 || row.track_inventory === false || row.track_inventory === "0"
      ? 0
      : 1;
  const payload: Record<string, unknown> = {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.short_description || row.description || "",
    price: row.price,
    category: row.category,
    badge: row.badge ?? null,
    image: row.image || null,
    track_inventory: trackInventory,
    stock_quantity: trackInventory === 1 ? Number(row.stock_quantity ?? 0) : null,
    short_description: row.short_description || "",
    full_description: row.full_description || "",
    features: row.features || "",
    seo_title: row.seo_title || "",
    meta_description: row.meta_description || "",
    focus_keyword: row.focus_keyword || "",
    active,
    product_type: row.product_type || "physical",
  };
  if (row.tax_class_id != null && row.tax_class_id !== "") {
    payload.tax_class_id = Number(row.tax_class_id);
  }
  if (row.requires_shipping != null) {
    payload.requires_shipping =
      row.requires_shipping === 0 ||
      row.requires_shipping === false ||
      row.requires_shipping === "0"
        ? 0
        : 1;
  }
  return payload;
}

/** Build blog PUT payload from a list row with only `status` overridden. */
export function blogBulkPayload(
  row: Record<string, unknown>,
  status: "published" | "draft"
): Record<string, unknown> {
  let faqs = row.faqs;
  if (typeof faqs === "string") {
    try {
      faqs = JSON.parse(faqs);
    } catch {
      faqs = [];
    }
  }
  return {
    id: row.id,
    title: row.title,
    slug: row.slug || "",
    excerpt: row.excerpt || "",
    content: row.content || "",
    category: row.category || "Guides",
    emoji: row.emoji || "📝",
    badge: row.badge || "guide",
    badgeText: row.badgeText || "Guide",
    featured_image: row.featured_image || "",
    meta_title: row.meta_title || "",
    meta_description: row.meta_description || "",
    focus_keyword: row.focus_keyword || "",
    status,
    featured: !!row.featured,
    canonical_url: row.canonical_url || "",
    faqs: faqs || [],
  };
}
