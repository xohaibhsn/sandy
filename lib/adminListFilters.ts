/** Pure helpers for admin product/blog list search, filters, counts, sort, paginate. */

export type ProductStatusFilter = "all" | "active" | "inactive";
export type ProductTypeFilter = "all" | "physical" | "digital" | "service";
export type ProductStockFilter = "all" | "in_stock" | "out_of_stock" | "not_tracked";
export type BlogStatusFilter = "all" | "published" | "draft";

export type SortDir = "asc" | "desc";

export type ProductListItem = {
  id: number;
  name?: string;
  slug?: string;
  category?: string;
  price?: string | number;
  product_type?: string;
  active?: number | boolean | string;
  track_inventory?: number | boolean | string;
  stock_quantity?: number | string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
};

export type BlogListItem = {
  id: number;
  title?: string;
  slug?: string;
  category?: string;
  status?: string;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
};

function norm(s: unknown): string {
  return String(s ?? "")
    .toLowerCase()
    .trim();
}

export function isProductActive(p: ProductListItem): boolean {
  return !(p.active === 0 || p.active === false || p.active === "0");
}

export function isInventoryTracked(p: ProductListItem): boolean {
  return !(p.track_inventory === 0 || p.track_inventory === false || p.track_inventory === "0");
}

export function productStockBucket(p: ProductListItem): ProductStockFilter {
  if (!isInventoryTracked(p)) return "not_tracked";
  const qty = Number(p.stock_quantity ?? 0);
  if (!Number.isFinite(qty) || qty <= 0) return "out_of_stock";
  return "in_stock";
}

export function productTypeOf(p: ProductListItem): "physical" | "digital" | "service" {
  const t = String(p.product_type || "physical").toLowerCase();
  if (t === "digital" || t === "service") return t;
  return "physical";
}

export function matchesProductSearch(p: ProductListItem, q: string): boolean {
  const query = norm(q);
  if (!query) return true;
  const hay = [p.name, p.slug, p.category, (p as { sku?: string }).sku]
    .map(norm)
    .join(" ");
  return hay.includes(query);
}

export function matchesBlogSearch(p: BlogListItem, q: string): boolean {
  const query = norm(q);
  if (!query) return true;
  const hay = [p.title, p.slug, p.category].map(norm).join(" ");
  return hay.includes(query);
}

export function filterProducts(
  items: ProductListItem[],
  opts: {
    search?: string;
    status?: ProductStatusFilter;
    type?: ProductTypeFilter;
    category?: string; // "" or "all" = any
    stock?: ProductStockFilter;
  }
): ProductListItem[] {
  const status = opts.status || "all";
  const type = opts.type || "all";
  const stock = opts.stock || "all";
  const cat = opts.category && opts.category !== "all" ? opts.category : "";
  return items.filter((p) => {
    if (!matchesProductSearch(p, opts.search || "")) return false;
    if (status === "active" && !isProductActive(p)) return false;
    if (status === "inactive" && isProductActive(p)) return false;
    if (type !== "all" && productTypeOf(p) !== type) return false;
    if (cat && String(p.category || "") !== cat) return false;
    if (stock !== "all" && productStockBucket(p) !== stock) return false;
    return true;
  });
}

export function filterBlogPosts(
  items: BlogListItem[],
  opts: {
    search?: string;
    status?: BlogStatusFilter;
    category?: string;
  }
): BlogListItem[] {
  const status = opts.status || "all";
  const cat = opts.category && opts.category !== "all" ? opts.category : "";
  return items.filter((p) => {
    if (!matchesBlogSearch(p, opts.search || "")) return false;
    const st = String(p.status || "published").toLowerCase();
    if (status === "published" && st !== "published") return false;
    if (status === "draft" && st !== "draft") return false;
    if (cat && String(p.category || "") !== cat) return false;
    return true;
  });
}

export type StatusCount = { key: string; label: string; count: number };

export function productStatusCounts(items: ProductListItem[]): StatusCount[] {
  let active = 0;
  let inactive = 0;
  for (const p of items) {
    if (isProductActive(p)) active += 1;
    else inactive += 1;
  }
  return [
    { key: "all", label: "All", count: items.length },
    { key: "active", label: "Active", count: active },
    { key: "inactive", label: "Inactive", count: inactive },
  ];
}

export function blogStatusCounts(items: BlogListItem[]): StatusCount[] {
  let published = 0;
  let draft = 0;
  for (const p of items) {
    const st = String(p.status || "published").toLowerCase();
    if (st === "draft") draft += 1;
    else published += 1;
  }
  return [
    { key: "all", label: "All", count: items.length },
    { key: "published", label: "Published", count: published },
    { key: "draft", label: "Drafts", count: draft },
  ];
}

export function uniqueCategories(items: { category?: string }[]): string[] {
  const set = new Set<string>();
  for (const it of items) {
    const c = String(it.category || "").trim();
    if (c) set.add(c);
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

function parsePrice(v: unknown): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const n = Number(String(v ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function dateMs(v: unknown): number {
  if (!v) return 0;
  const t = Date.parse(String(v));
  return Number.isFinite(t) ? t : 0;
}

export type ProductSortKey = "name" | "price" | "stock" | "date" | "default";
export type BlogSortKey = "title" | "date" | "default";

export function sortProducts(
  items: ProductListItem[],
  key: ProductSortKey,
  dir: SortDir = "asc"
): ProductListItem[] {
  if (key === "default") return items.slice();
  const mul = dir === "asc" ? 1 : -1;
  return items.slice().sort((a, b) => {
    let cmp = 0;
    if (key === "name") cmp = norm(a.name).localeCompare(norm(b.name));
    else if (key === "price") cmp = parsePrice(a.price) - parsePrice(b.price);
    else if (key === "stock") {
      const sa = isInventoryTracked(a) ? Number(a.stock_quantity ?? 0) : -1;
      const sb = isInventoryTracked(b) ? Number(b.stock_quantity ?? 0) : -1;
      cmp = sa - sb;
    } else if (key === "date") {
      cmp = dateMs(a.updated_at || a.created_at) - dateMs(b.updated_at || b.created_at);
    }
    return cmp * mul;
  });
}

export function sortBlogPosts(
  items: BlogListItem[],
  key: BlogSortKey,
  dir: SortDir = "asc"
): BlogListItem[] {
  if (key === "default") return items.slice();
  const mul = dir === "asc" ? 1 : -1;
  return items.slice().sort((a, b) => {
    let cmp = 0;
    if (key === "title") cmp = norm(a.title).localeCompare(norm(b.title));
    else if (key === "date") {
      cmp = dateMs(a.updated_at || a.created_at) - dateMs(b.updated_at || b.created_at);
    }
    return cmp * mul;
  });
}

export function paginate<T>(items: T[], page: number, pageSize: number): {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  items: T[];
} {
  const size = Math.max(1, pageSize | 0);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / size) || 1);
  const safePage = Math.min(Math.max(1, page | 0), totalPages);
  const start = (safePage - 1) * size;
  return {
    page: safePage,
    totalPages,
    total,
    pageSize: size,
    items: items.slice(start, start + size),
  };
}

/** Role helper: writer sees blog only; manager/super_admin see products. */
export function canEditProducts(role: string | null | undefined): boolean {
  return role === "manager" || role === "super_admin";
}

export function canEditBlog(role: string | null | undefined): boolean {
  return (
    role === "writer" ||
    role === "manager" ||
    role === "super_admin" ||
    role === "admin"
  );
}
