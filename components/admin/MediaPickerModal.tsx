"use client";

import { useCallback, useEffect, useState } from "react";
import { cloudinaryLoader } from "@/lib/imageLoader";

export type MediaPickerAsset = {
  id: number;
  url: string;
  alt_text: string;
  title: string;
  folder: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onSelect: (asset: MediaPickerAsset) => void;
};

type ListResponse = {
  enabled?: boolean;
  note?: string;
  items?: MediaPickerAsset[];
  total?: number;
  page?: number;
  pageSize?: number;
};

function thumbUrl(url: string): string {
  try {
    return cloudinaryLoader({ src: url, width: 300 });
  } catch {
    return url;
  }
}

export default function MediaPickerModal({ open, onClose, onSelect }: Props) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (): Promise<ListResponse> => {
    const params = new URLSearchParams({ page: String(page) });
    if (q.trim()) params.set("q", q.trim());
    const res = await fetch(`/api/admin-media?${params.toString()}`, {
      credentials: "same-origin",
    });
    return (await res.json()) as ListResponse;
  }, [page, q]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      try {
        const json = await load();
        if (cancelled) return;
        setData(json);
      } catch {
        if (cancelled) return;
        setData({
          enabled: false,
          note: "Run migration 0014 to enable the media library",
          items: [],
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, load]);

  if (!open) return null;

  const enabled = data?.enabled !== false;
  const items = data?.items || [];
  const total = data?.total || 0;
  const pageSize = data?.pageSize || 24;
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose from library"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 12000,
        background: "rgba(0,0,0,0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "min(920px, 96vw)",
          maxHeight: "90vh",
          overflow: "auto",
          background: "#fff",
          borderRadius: 12,
          padding: 16,
          color: "#111",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
          <strong style={{ fontSize: 16 }}>Choose from library</strong>
          <button type="button" onClick={onClose} style={{ border: "none", background: "#eee", borderRadius: 6, padding: "6px 10px", cursor: "pointer" }}>
            Close
          </button>
        </div>

        {!enabled ? (
          <p style={{ color: "#666", margin: "12px 0" }}>{data?.note || "Run migration 0014 to enable the media library"}</p>
        ) : (
          <>
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <input
                value={q}
                onChange={(e) => {
                  setPage(1);
                  setQ(e.target.value);
                }}
                placeholder="Search title, alt, folder"
                style={{ flex: 1, border: "1px solid #ddd", borderRadius: 8, padding: "8px 10px" }}
              />
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  void load()
                    .then((json) => setData(json))
                    .catch(() =>
                      setData({
                        enabled: false,
                        note: "Run migration 0014 to enable the media library",
                        items: [],
                      })
                    )
                    .finally(() => setLoading(false));
                }}
                style={{ background: "#5B21B6", color: "#fff", border: "none", borderRadius: 8, padding: "8px 14px", cursor: "pointer" }}
              >
                Search
              </button>
            </div>
            {loading ? <p style={{ color: "#666" }}>Loading…</p> : null}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
                gap: 10,
              }}
            >
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item);
                    onClose();
                  }}
                  style={{
                    border: "1px solid #e5e5e5",
                    borderRadius: 8,
                    padding: 6,
                    background: "#fafafa",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <div
                    role="img"
                    aria-label={item.alt_text || item.title || "media"}
                    style={{
                      width: "100%",
                      height: 90,
                      borderRadius: 6,
                      background: `#eee url(${JSON.stringify(thumbUrl(item.url))}) center/cover no-repeat`,
                    }}
                  />
                  <div style={{ fontSize: 11, marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {item.title || item.alt_text || item.folder}
                  </div>
                </button>
              ))}
            </div>
            {items.length === 0 && !loading ? <p style={{ color: "#666", marginTop: 12 }}>No images found.</p> : null}
            <div style={{ display: "flex", gap: 8, marginTop: 14, alignItems: "center" }}>
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} style={{ padding: "6px 10px" }}>
                Prev
              </button>
              <span style={{ fontSize: 12, color: "#666" }}>
                Page {page} / {pages}
              </span>
              <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} style={{ padding: "6px 10px" }}>
                Next
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
