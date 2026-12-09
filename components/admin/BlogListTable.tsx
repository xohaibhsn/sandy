"use client";

import { useMemo, useState } from "react";
import {
  blogStatusCounts,
  filterBlogPosts,
  paginate,
  sortBlogPosts,
  uniqueCategories,
  type BlogListItem,
  type BlogSortKey,
  type BlogStatusFilter,
  type SortDir,
} from "@/lib/adminListFilters";
import { blogBulkPayload, runBulkSequential } from "@/lib/bulkRunner";
import {
  analyzeReadability,
  analyzeSeo,
  overallTraffic,
  type Traffic,
} from "@/lib/seoAnalysis";
import { SITE_URL } from "@/lib/site";
import ConfirmDialog from "./ConfirmDialog";

const DOT: Record<Traffic | "grey", string> = {
  green: "#166534",
  orange: "#9A3412",
  red: "#B91C1C",
  grey: "#9CA3AF",
};

function blogSeoDot(
  p: BlogListItem,
  otherFocusKeywords: string[]
): { traffic: Traffic | "grey"; label: string } {
  const kw = String(p.focus_keyword || "").trim();
  if (!kw) return { traffic: "grey", label: "No keyphrase" };
  const checks = analyzeSeo({
    kind: "blog",
    focusKeyword: kw,
    seoTitleField: String(p.meta_title || ""),
    metaDescriptionField: String(p.meta_description || ""),
    slug: String(p.slug || ""),
    h1: String(p.title || ""),
    bodyHtml: String(p.content || p.excerpt || ""),
    excerpt: String(p.excerpt || ""),
    otherFocusKeywords,
  });
  const t = overallTraffic(checks);
  return { traffic: t, label: `SEO: ${t}` };
}

function blogReadDot(p: BlogListItem): { traffic: Traffic; label: string } {
  const result = analyzeReadability(String(p.content || p.excerpt || ""));
  const t = overallTraffic(result.checks);
  return { traffic: t, label: `Readability: ${t}` };
}

type Props = {
  posts: BlogListItem[];
  canBulkEdit: boolean;
  onEdit: (p: BlogListItem) => void;
  onDelete: (id: number) => void;
  onBulkSave: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  onBulkDone: () => void | Promise<unknown>;
};

const PAGE_SIZE = 20;

export default function BlogListTable({
  posts,
  canBulkEdit,
  onEdit,
  onDelete,
  onBulkSave,
  onBulkDone,
}: Props) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<BlogStatusFilter>("all");
  const [category, setCategory] = useState("all");
  const [sortKey, setSortKey] = useState<BlogSortKey>("default");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkAction, setBulkAction] = useState<"publish" | "draft" | "">("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [bulkProgress, setBulkProgress] = useState("");
  const [bulkError, setBulkError] = useState("");
  const [busy, setBusy] = useState(false);

  const categories = useMemo(() => uniqueCategories(posts), [posts]);
  const counts = useMemo(() => blogStatusCounts(posts), [posts]);

  const filtered = useMemo(() => {
    const f = filterBlogPosts(posts, { search, status, category });
    return sortBlogPosts(f, sortKey, sortDir);
  }, [posts, search, status, category, sortKey, sortDir]);

  const paged = useMemo(() => paginate(filtered, page, PAGE_SIZE), [filtered, page]);

  const otherKeywordsFor = (id: number) =>
    posts
      .filter((x) => Number(x.id) !== Number(id))
      .map((x) => String(x.focus_keyword || ""))
      .filter(Boolean);

  const toggleSort = (key: BlogSortKey) => {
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

  const runBulk = async () => {
    setConfirmOpen(false);
    if (!bulkAction || selectedRows.length === 0) return;
    setBusy(true);
    setBulkError("");
    const nextStatus = bulkAction === "publish" ? "published" : "draft";
    const result = await runBulkSequential(
      selectedRows,
      async (row) => {
        const payload = blogBulkPayload(row as Record<string, unknown>, nextStatus);
        return onBulkSave(payload);
      },
      {
        onProgress: (p) => setBulkProgress(`${p.done} / ${p.total} done`),
      }
    );
    if (result.failed && result.failed.ok === false) {
      const title = String((result.failed.item as BlogListItem).title || result.failed.item.id);
      setBulkError(`Stopped: failed on "${title}" — ${result.failed.error}`);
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
    <div data-blog-list-table="1">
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
          placeholder="Search title, slug, category…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            resetPage();
          }}
          aria-label="Search blog posts"
          style={{
            minWidth: 200,
            padding: "8px 12px",
            border: "1px solid #D4D4D4",
            borderRadius: 8,
            fontSize: 13,
            color: "#111",
            background: "#fff",
          }}
        />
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
      </div>

      <div
        data-status-counts="blog"
        style={{ padding: "10px 16px", fontSize: 13, color: "#333", display: "flex", gap: 8, flexWrap: "wrap" }}
      >
        {counts.map((c, i) => (
          <span key={c.key}>
            {i > 0 ? <span style={{ color: "#999" }}> | </span> : null}
            <button
              type="button"
              onClick={() => {
                setStatus(c.key as BlogStatusFilter);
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
            <option value="publish">Publish</option>
            <option value="draft">Move to Draft</option>
          </select>
          <button
            type="button"
            className="action-btn btn-view"
            disabled={!bulkAction || selectedRows.length === 0 || busy}
            onClick={() => setConfirmOpen(true)}
            data-bulk-apply="blog"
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
                <button type="button" style={thBtn} onClick={() => toggleSort("title")}>
                  Title{sortKey === "title" ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                </button>
              </th>
              <th>Category</th>
              <th>Status</th>
              <th>SEO</th>
              <th>Readability</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {paged.items.length === 0 && (
              <tr>
                <td
                  colSpan={canBulkEdit ? 8 : 7}
                  data-blog-empty="1"
                  style={{ textAlign: "center", color: "#999", padding: "24px" }}
                >
                  No blog posts match these filters.
                </td>
              </tr>
            )}
            {paged.items.map((p) => {
              const published = String(p.status || "published").toLowerCase() === "published";
              const seo = blogSeoDot(p, otherKeywordsFor(Number(p.id)));
              const read = blogReadDot(p);
              const viewUrl = published && p.slug ? `${SITE_URL}/blog/${p.slug}` : null;
              return (
                <tr key={p.id} data-blog-id={String(p.id)} className="admin-list-row">
                  {canBulkEdit && (
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Select ${p.title}`}
                        checked={selected.has(Number(p.id))}
                        onChange={() => toggleOne(Number(p.id))}
                      />
                    </td>
                  )}
                  <td>
                    {p.featured_image ? (
                      <div
                        aria-hidden
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 6,
                          border: "1px solid rgba(139,0,255,0.3)",
                          backgroundImage: `url(${String(p.featured_image)})`,
                          backgroundSize: "cover",
                          backgroundPosition: "center",
                        }}
                      />
                    ) : (
                      <span style={{ fontSize: "20px" }}>{String(p.emoji || "📝")}</span>
                    )}
                  </td>
                  <td
                    style={{
                      fontWeight: 600,
                      maxWidth: "240px",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {p.featured ? <span style={{ color: "#5B21B6", marginRight: 4 }}>⭐</span> : null}
                    {String(p.title || "")}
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
                  <td>
                    <span
                      style={{
                        fontSize: "11px",
                        padding: "3px 10px",
                        borderRadius: "10px",
                        fontWeight: 700,
                        background: published ? "rgba(0,200,100,0.12)" : "rgba(255,180,0,0.12)",
                        border: published
                          ? "1px solid rgba(0,200,100,0.3)"
                          : "1px solid rgba(255,180,0,0.3)",
                        color: published ? "#00c864" : "#ffb400",
                      }}
                    >
                      {published ? "Published" : "Draft"}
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
                  <td>
                    <span
                      title={read.label}
                      aria-label={read.label}
                      data-readability-dot={read.traffic}
                      style={{
                        display: "inline-block",
                        width: 10,
                        height: 10,
                        borderRadius: "50%",
                        background: DOT[read.traffic],
                      }}
                    />
                  </td>
                  <td className="admin-row-actions" style={{ whiteSpace: "nowrap" }}>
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
          data-list-pagination="blog"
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
          bulkAction === "draft"
            ? `Move ${selectedRows.length} post${selectedRows.length === 1 ? "" : "s"} to Draft?`
            : `Publish ${selectedRows.length} post${selectedRows.length === 1 ? "" : "s"}?`
        }
        confirmLabel="Apply"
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
