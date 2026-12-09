"use client";

import { useMemo, useState } from "react";
import {
  filterProducts,
  paginate,
  productStatusCounts,
  sortProducts,
  uniqueCategories,
  type ProductListItem,
  type ProductSortKey,
  type ProductStatusFilter,
  type ProductStockFilter,
  type ProductTypeFilter,
  type SortDir,
} from "@/lib/adminListFilters";
import { productBulkPayload, runBulkSequential } from "@/lib/bulkRunner";
import { analyzeSeo, overallTraffic, type Traffic } from "@/lib/seoAnalysis";
import { formatPrice, parsePrice, SITE_URL } from "@/lib/site";
import ConfirmDialog from "./ConfirmDialog";

const DOT: Record<Traffic | "grey", string> = {
  green: "#166534",
  orange: "#9A3412",
  red: "#B91C1C",
  grey: "#9CA3AF",
};

function productSeoDot(
  p: ProductListItem,
  otherFocusKeywords: string[]
): { traffic: Traffic | "grey"; label: string } {
  const kw = String(p.focus_keyword || "").trim();
  if (!kw) return { traffic: "grey", label: "No keyphrase" };
  const checks = analyzeSeo({
    kind: "product",
    focusKeyword: kw,
    seoTitleField: String(p.seo_title || ""),
    metaDescriptionField: String(p.meta_description || ""),
    slug: String(p.slug || ""),
    h1: String(p.name || ""),
    bodyHtml: `${p.short_description || ""}\n${p.full_description || ""}`,
    shortDescription: String(p.short_description || ""),
    longDescription: String(p.full_description || ""),
    otherFocusKeywords,
  });
  const t = overallTraffic(checks);
  return { traffic: t, label: `SEO: ${t}` };
}

type Props = {
  products: ProductListItem[];
  canBulkEdit: boolean;
  formatPriceFn?: (n: number) => string;
  onEdit: (p: ProductListItem) => void;
  onDelete: (id: number) => void;
  onBulkSave: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  onBulkDone: () => void | Promise<unknown>;
};

const PAGE_SIZE = 20;

export default function ProductListTable({
  products,
  canBulkEdit,
  formatPriceFn = formatPrice,
  onEdit,
  onDelete,
  onBulkSave,
  onBulkDone,
}: Props) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ProductStatusFilter>("all");
  const [type, setType] = useState<ProductTypeFilter>("all");
  const [category, setCategory] = useState("all");
  const [stock, setStock] = useState<ProductStockFilter>("all");
  const [sortKey, setSortKey] = useState<ProductSortKey>("default");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkAction, setBulkAction] = useState<"activate" | "deactivate" | "">("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<string>("");
  const [bulkError, setBulkError] = useState("");
  const [busy, setBusy] = useState(false);

  const categories = useMemo(() => uniqueCategories(products), [products]);
  const counts = useMemo(() => productStatusCounts(products), [products]);

  const filtered = useMemo(() => {
    const f = filterProducts(products, { search, status, type, category, stock });
    return sortProducts(f, sortKey, sortDir);
  }, [products, search, status, type, category, stock, sortKey, sortDir]);

  const paged = useMemo(() => paginate(filtered, page, PAGE_SIZE), [filtered, page]);

  const otherKeywordsFor = (id: number) =>
    products
      .filter((x) => Number(x.id) !== Number(id))
      .map((x) => String(x.focus_keyword || ""))
      .filter(Boolean);

  const toggleSort = (key: ProductSortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const allFilteredIds = filtered.map((p) => Number(p.id));
  const allSelected =
    allFilteredIds.length > 0 && allFilteredIds.every((id) => selected.has(id));

  const toggleSelectAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(allFilteredIds));
  };

  const toggleOne = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedRows = filtered.filter((p) => selected.has(Number(p.id)));

  const askBulk = () => {
    if (!bulkAction || selectedRows.length === 0 || !canBulkEdit) return;
    setConfirmOpen(true);
  };

  const runBulk = async () => {
    setConfirmOpen(false);
    if (!bulkAction || selectedRows.length === 0) return;
    setBusy(true);
    setBulkError("");
    const active: 0 | 1 = bulkAction === "activate" ? 1 : 0;
    const result = await runBulkSequential(selectedRows, async (row) => {
      const payload = productBulkPayload(row as Record<string, unknown>, active);
      return onBulkSave(payload);
    }, {
      onProgress: (p) => setBulkProgress(`${p.done} / ${p.total} done`),
    });
    if (result.failed && result.failed.ok === false) {
      const name = String((result.failed.item as ProductListItem).name || result.failed.item.id);
      setBulkError(`Stopped: failed on "${name}" — ${result.failed.error}`);
    } else {
      setBulkProgress(`${result.completed.length} / ${result.completed.length} done`);
      setSelected(new Set());
      setBulkAction("");
    }
    setBusy(false);
    await onBulkDone();
  };

  const resetPage = () => setPage(1);

  return (
    <div data-product-list-table="1">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          padding: "12px 16px",
          borderBottom: "1px solid #E5E5E5",
          alignItems: "center",
        }}
      >
        <input
          type="search"
          placeholder="Search name, slug…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            resetPage();
          }}
          aria-label="Search products"
          style={{
            minWidth: 180,
            padding: "8px 12px",
            border: "1px solid #D4D4D4",
            borderRadius: 8,
            fontSize: 13,
            color: "#111",
            background: "#fff",
          }}
        />
        <select
          aria-label="Filter by type"
          value={type}
          onChange={(e) => {
            setType(e.target.value as ProductTypeFilter);
            resetPage();
          }}
          style={selectStyle}
        >
          <option value="all">All types</option>
          <option value="physical">Physical</option>
          <option value="digital">Digital</option>
          <option value="service">Service</option>
        </select>
        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            resetPage();
          }}
          style={selectStyle}
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by stock"
          value={stock}
          onChange={(e) => {
            setStock(e.target.value as ProductStockFilter);
            resetPage();
          }}
          style={selectStyle}
        >
          <option value="all">All stock</option>
          <option value="in_stock">In stock</option>
          <option value="out_of_stock">Out of stock</option>
          <option value="not_tracked">Not tracked</option>
        </select>
      </div>

      <div
        data-status-counts="products"
        style={{ padding: "10px 16px", fontSize: 13, color: "#333", display: "flex", gap: 8, flexWrap: "wrap" }}
      >
        {counts.map((c, i) => (
          <span key={c.key}>
            {i > 0 ? <span style={{ color: "#999" }}> | </span> : null}
            <button
              type="button"
              onClick={() => {
                setStatus(c.key as ProductStatusFilter);
                resetPage();
              }}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: status === c.key ? "#5B21B6" : "#333",
                fontWeight: status === c.key ? 700 : 500,
                padding: 0,
                fontSize: 13,
              }}
            >
              {c.label} ({c.count})
            </button>
          </span>
        ))}
      </div>

      {canBulkEdit && (
        <div
          style={{
            padding: "8px 16px",
            display: "flex",
            gap: 8,
            alignItems: "center",
            flexWrap: "wrap",
            borderBottom: "1px solid #F0F0F0",
          }}
        >
          <select
            aria-label="Bulk actions"
            value={bulkAction}
            onChange={(e) => setBulkAction(e.target.value as typeof bulkAction)}
            style={selectStyle}
            disabled={busy}
          >
            <option value="">Bulk actions</option>
            <option value="activate">Activate</option>
            <option value="deactivate">Deactivate</option>
          </select>
          <button
            type="button"
            className="action-btn btn-view"
            disabled={!bulkAction || selectedRows.length === 0 || busy}
            onClick={askBulk}
            data-bulk-apply="products"
          >
            Apply
          </button>
          {bulkProgress ? (
            <span data-bulk-progress="1" style={{ fontSize: 12, color: "#666" }}>
              {bulkProgress}
            </span>
          ) : null}
          {bulkError ? (
            <span data-bulk-error="1" style={{ fontSize: 12, color: "#B91C1C" }}>
              {bulkError}
            </span>
          ) : null}
        </div>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {canBulkEdit && (
                <th style={{ width: 36 }}>
                  <input
                    type="checkbox"
                    aria-label="Select all filtered"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                  />
                </th>
              )}
              <th>Image</th>
              <th>
                <button type="button" style={thBtn} onClick={() => toggleSort("name")}>
                  Name{sortKey === "name" ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                </button>
              </th>
              <th>Category</th>
              <th>
                <button type="button" style={thBtn} onClick={() => toggleSort("price")}>
                  Price{sortKey === "price" ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                </button>
              </th>
              <th>
                <button type="button" style={thBtn} onClick={() => toggleSort("stock")}>
                  Inventory{sortKey === "stock" ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                </button>
              </th>
              <th>Status</th>
              <th>SEO</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {paged.items.length === 0 && (
              <tr>
                <td
                  colSpan={canBulkEdit ? 9 : 8}
                  data-products-empty="1"
                  style={{ textAlign: "center", color: "#999", padding: "24px" }}
                >
                  No products match these filters.
                </td>
              </tr>
            )}
            {paged.items.map((p) => {
              const active = !(p.active === 0 || p.active === false || p.active === "0");
              const tracked = !(
                p.track_inventory === 0 ||
                p.track_inventory === false ||
                p.track_inventory === "0"
              );
              const seo = productSeoDot(p, otherKeywordsFor(Number(p.id)));
              const viewUrl = active && p.slug ? `${SITE_URL}/products/${p.slug}` : null;
              return (
                <tr key={p.id} data-product-id={String(p.id)} className="admin-list-row">
                  {canBulkEdit && (
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Select ${p.name}`}
                        checked={selected.has(Number(p.id))}
                        onChange={() => toggleOne(Number(p.id))}
                      />
                    </td>
                  )}
                  <td>
                    <div
                      className="product-thumb"
                      style={
                        p.image
                          ? {
                              backgroundImage: `url(${String(p.image)})`,
                              backgroundSize: "cover",
                              backgroundPosition: "center",
                            }
                          : undefined
                      }
                      aria-hidden
                    >
                      {p.image ? null : String(p.emoji || "📦")}
                    </div>
                  </td>
                  <td style={{ fontWeight: 600 }}>
                    {String(p.name || "")}
                    {p.product_type === "digital" || p.product_type === "service" ? (
                      <span
                        data-product-type-badge={String(p.product_type)}
                        style={{ marginLeft: 8, fontSize: 11, opacity: 0.75 }}
                      >
                        {p.product_type === "digital" ? "Digital" : "Service"}
                      </span>
                    ) : null}
                  </td>
                  <td>
                    <span
                      style={{
                        background: "rgba(139,0,255,0.1)",
                        border: "1px solid rgba(139,0,255,0.2)",
                        padding: "3px 10px",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                    >
                      {String(p.category || "")}
                    </span>
                  </td>
                  <td style={{ fontWeight: 700, color: "#5B21B6" }}>
                    {formatPriceFn(parsePrice(p.price))}
                  </td>
                  <td>
                    {tracked
                      ? "Stock: " + String(p.stock_quantity ?? 0)
                      : "Inventory: Not tracked"}
                  </td>
                  <td>
                    <span
                      className={`status-badge ${active ? "status-delivered" : "status-pending"}`}
                    >
                      {active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    <span
                      title={seo.label}
                      aria-label={seo.label}
                      data-seo-dot={seo.traffic}
                      style={{
                        display: "inline-block",
                        width: 10,
                        height: 10,
                        borderRadius: "50%",
                        background: DOT[seo.traffic],
                      }}
                    />
                  </td>
                  <td className="admin-row-actions">
                    <button type="button" className="action-btn btn-edit" onClick={() => onEdit(p)}>
                      Edit
                    </button>
                    {viewUrl ? (
                      <a href={viewUrl} target="_blank" rel="noopener noreferrer">
                        <button type="button" className="action-btn btn-view">
                          View
                        </button>
                      </a>
                    ) : null}
                    <button
                      type="button"
                      className="action-btn btn-delete"
                      onClick={() => onDelete(Number(p.id))}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {paged.totalPages > 1 && (
        <div
          data-list-pagination="products"
          style={{
            display: "flex",
            gap: 8,
            alignItems: "center",
            justifyContent: "flex-end",
            padding: "12px 16px",
            fontSize: 13,
            color: "#333",
          }}
        >
          <span>
            Page {paged.page} of {paged.totalPages} ({paged.total} items)
          </span>
          <button
            type="button"
            className="action-btn btn-view"
            disabled={paged.page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </button>
          <button
            type="button"
            className="action-btn btn-view"
            disabled={paged.page >= paged.totalPages}
            onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
          >
            Next
          </button>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm bulk action"
        message={
          bulkAction === "deactivate"
            ? `Deactivate ${selectedRows.length} product${selectedRows.length === 1 ? "" : "s"}?`
            : `Activate ${selectedRows.length} product${selectedRows.length === 1 ? "" : "s"}?`
        }
        confirmLabel="Apply"
        tone={bulkAction === "deactivate" ? "danger" : "default"}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          void runBulk();
        }}
      />
    </div>
  );
}

const selectStyle: Record<string, string | number> = {
  padding: "8px 10px",
  border: "1px solid #D4D4D4",
  borderRadius: 8,
  fontSize: 13,
  color: "#111",
  background: "#fff",
};

const thBtn: Record<string, string | number> = {
  background: "none",
  border: "none",
  cursor: "pointer",
  fontWeight: 700,
  fontSize: "inherit",
  color: "inherit",
  padding: 0,
};
