"use client";

import { useCallback, useEffect, useState } from "react";
import { cloudinaryLoader } from "@/lib/imageLoader";

const MEDIA_FOLDERS = [
  "sandy/products",
  "sandy/logo",
  "sandy/hero-slides",
  "sandy/whatsapp-icon",
  "sandy/og",
] as const;

type MediaItem = {
  id: number;
  url: string;
  folder: string;
  mime: string | null;
  width: number | null;
  height: number | null;
  bytes: number | null;
  alt_text: string;
  title: string;
  created_at: string;
};

type UsageRef = { type: string; id: number | string; name: string };

function thumbUrl(url: string): string {
  try {
    return cloudinaryLoader({ src: url, width: 300 });
  } catch {
    return url;
  }
}

function fmtBytes(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function Thumb({ url, label, height }: { url: string; label: string; height: number }) {
  return (
    <div
      role="img"
      aria-label={label || "media"}
      style={{
        width: "100%",
        height,
        borderRadius: 8,
        backgroundColor: "#222",
        backgroundImage: `url(${JSON.stringify(thumbUrl(url))})`,
        backgroundPosition: "center",
        backgroundSize: "cover",
        backgroundRepeat: "no-repeat",
      }}
    />
  );
}

export default function MediaLibrary({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const [enabled, setEnabled] = useState(true);
  const [note, setNote] = useState("");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);
  const [q, setQ] = useState("");
  const [folder, setFolder] = useState("");
  const [missingAlt, setMissingAlt] = useState(false);
  const [missingAltCount, setMissingAltCount] = useState(0);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [editAlt, setEditAlt] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [usage, setUsage] = useState<UsageRef[]>([]);
  const [msg, setMsg] = useState("");
  const [importMsg, setImportMsg] = useState("");

  const applyList = useCallback((data: Record<string, unknown>) => {
    if (!data.enabled) {
      setEnabled(false);
      setNote(String(data.note || "Run migration 0014 to enable the media library"));
      setItems([]);
      setTotal(0);
      setMissingAltCount(0);
      return;
    }
    setEnabled(true);
    setItems(Array.isArray(data.items) ? (data.items as MediaItem[]) : []);
    setTotal(Number(data.total) || 0);
    setPageSize(Number(data.pageSize) || 24);
    setMissingAltCount(Number(data.missingAltCount) || 0);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page) });
    if (q.trim()) params.set("q", q.trim());
    if (folder) params.set("folder", folder);
    if (missingAlt) params.set("missing_alt", "1");
    void (async () => {
      try {
        const res = await fetch(`/api/admin-media?${params.toString()}`, { credentials: "same-origin" });
        const data = await res.json();
        if (cancelled) return;
        applyList(data);
      } catch {
        if (cancelled) return;
        setEnabled(false);
        setNote("Run migration 0014 to enable the media library");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [page, q, folder, missingAlt, applyList]);

  const selectItem = (item: MediaItem) => {
    setSelected(item);
    setEditAlt(item.alt_text || "");
    setEditTitle(item.title || "");
    setMsg("");
    setUsage([]);
    void (async () => {
      try {
        const res = await fetch(`/api/admin-media?usage=${item.id}`, { credentials: "same-origin" });
        const d = await res.json();
        setUsage(Array.isArray(d.usage) ? d.usage : []);
      } catch {
        setUsage([]);
      }
    })();
  };

  const saveMeta = async () => {
    if (!selected) return;
    setMsg("");
    const res = await fetch("/api/admin-media", {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: selected.id, alt_text: editAlt, title: editTitle }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg(String((data as { error?: string }).error || "Save failed"));
      return;
    }
    setMsg("Saved");
    setSelected({ ...selected, alt_text: editAlt, title: editTitle });
    setPage((p) => p);
  };

  const runImport = async () => {
    setImportMsg("");
    const res = await fetch("/api/admin-media", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "import_existing" }),
    });
    const data = await res.json().catch(() => ({})) as Record<string, unknown>;
    if (!res.ok) {
      setImportMsg(String(data.error || "Import failed"));
      return;
    }
    if (!data.enabled) {
      setImportMsg(String(data.note || "Migration required"));
      return;
    }
    setImportMsg(`Imported ${data.inserted} (scanned ${data.scanned}, skipped ${data.skipped})`);
    setPage(1);
  };

  const pages = Math.max(1, Math.ceil(total / pageSize));

  if (!enabled) {
    return (
      <div className="content-card" style={{ padding: 24 }} data-testid="media-library-disabled">
        <h2 style={{ marginBottom: 8 }}>Media Library</h2>
        <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 14 }}>{note}</p>
      </div>
    );
  }

  return (
    <div className="content-card" style={{ padding: 20 }} data-testid="media-library">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 14 }}>
        <h2 style={{ margin: 0, flex: 1 }}>Media Library</h2>
        {isSuperAdmin ? (
          <button type="button" className="add-btn" onClick={() => void runImport()}>
            Import existing images
          </button>
        ) : null}
      </div>
      {importMsg ? <p style={{ fontSize: 13, marginBottom: 10 }}>{importMsg}</p> : null}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
        <input
          value={q}
          onChange={(e) => {
            setPage(1);
            setQ(e.target.value);
          }}
          placeholder="Search title / alt / folder"
          style={{ minWidth: 180, flex: 1, padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(139,0,255,0.35)", background: "rgba(0,0,0,0.2)", color: "#fff" }}
        />
        <select
          value={folder}
          onChange={(e) => {
            setPage(1);
            setFolder(e.target.value);
          }}
          style={{ padding: "8px 10px", borderRadius: 8 }}
        >
          <option value="">All folders</option>
          {MEDIA_FOLDERS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            setPage(1);
            setMissingAlt((v) => !v);
          }}
          style={{
            padding: "8px 12px",
            borderRadius: 8,
            border: "1px solid rgba(139,0,255,0.35)",
            background: missingAlt ? "rgba(139,0,255,0.35)" : "transparent",
            color: "#fff",
            cursor: "pointer",
          }}
        >
          Missing alt text ({missingAltCount})
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 320px", gap: 16 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
            gap: 10,
          }}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectItem(item)}
              style={{
                border: selected?.id === item.id ? "2px solid #a78bfa" : "1px solid rgba(139,0,255,0.25)",
                borderRadius: 10,
                padding: 6,
                background: "rgba(0,0,0,0.2)",
                cursor: "pointer",
                textAlign: "left",
                color: "#fff",
              }}
            >
              <Thumb url={item.url} label={item.alt_text || item.title || ""} height={110} />
              <div style={{ fontSize: 11, marginTop: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {item.title || item.alt_text || item.folder}
              </div>
              {!item.alt_text ? (
                <div style={{ fontSize: 10, color: "#fbbf24", marginTop: 2 }}>Missing alt</div>
              ) : null}
            </button>
          ))}
          {items.length === 0 ? <p style={{ opacity: 0.7 }}>No media yet.</p> : null}
        </div>

        <div style={{ border: "1px solid rgba(139,0,255,0.25)", borderRadius: 10, padding: 12, minHeight: 280 }}>
          {!selected ? (
            <p style={{ opacity: 0.65, fontSize: 13 }}>Select an image for details.</p>
          ) : (
            <>
              <Thumb url={selected.url} label={selected.alt_text || selected.title || ""} height={180} />
              <div style={{ fontSize: 12, marginTop: 8, opacity: 0.8 }}>
                {selected.width && selected.height ? `${selected.width}×${selected.height}` : "—"} · {fmtBytes(selected.bytes)}
              </div>
              <div style={{ fontSize: 11, marginTop: 4, wordBreak: "break-all", opacity: 0.7 }}>{selected.folder}</div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(selected.url);
                  setMsg("URL copied");
                }}
                style={{ marginTop: 8, fontSize: 12, cursor: "pointer" }}
              >
                Copy URL
              </button>
              <label style={{ display: "block", marginTop: 12, fontSize: 12 }}>Title</label>
              <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} style={{ width: "100%", padding: 8, borderRadius: 6 }} />
              <label style={{ display: "block", marginTop: 8, fontSize: 12 }}>Alt text</label>
              <input value={editAlt} onChange={(e) => setEditAlt(e.target.value)} style={{ width: "100%", padding: 8, borderRadius: 6 }} />
              <button type="button" className="add-btn" style={{ marginTop: 10 }} onClick={() => void saveMeta()}>
                Save
              </button>
              {msg ? <div style={{ fontSize: 12, marginTop: 6 }}>{msg}</div> : null}
              <div style={{ marginTop: 14 }}>
                <strong style={{ fontSize: 12 }}>Used in</strong>
                {usage.length === 0 ? (
                  <p style={{ fontSize: 12, opacity: 0.65, marginTop: 4 }}>Not referenced.</p>
                ) : (
                  <ul style={{ margin: "6px 0 0", paddingLeft: 16, fontSize: 12 }}>
                    {usage.map((u) => (
                      <li key={`${u.type}-${u.id}`}>
                        {u.type}: {u.name || u.id}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, marginTop: 14, alignItems: "center" }}>
        <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
          Prev
        </button>
        <span style={{ fontSize: 12, opacity: 0.75 }}>
          Page {page} / {pages} · {total} items
        </span>
        <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
