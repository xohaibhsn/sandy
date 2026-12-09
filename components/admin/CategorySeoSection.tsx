"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminRequest } from "@/lib/adminRequest";
import { analyzeSeo, overallTraffic, type Traffic } from "@/lib/seoAnalysis";
import { categorySerpDescription, categorySerpTitle } from "@/lib/seoMetadata";
import {
  parseSeoOverride,
  seoCategoryKey,
  type SeoOverride,
} from "@/lib/seoOverrides";
import { SITE_URL } from "@/lib/site";
import SeoPanel from "./SeoPanel";
import MediaPickerModal from "./MediaPickerModal";
import ConfirmDialog from "./ConfirmDialog";

const DOT: Record<Traffic, string> = {
  green: "#166534",
  orange: "#9A3412",
  red: "#B91C1C",
};

type Draft = {
  title: string;
  description: string;
  focus: string;
  og_image: string;
  noindex: boolean;
};

function emptyDraft(): Draft {
  return { title: "", description: "", focus: "", og_image: "", noindex: false };
}

function draftFromOverride(ov: SeoOverride | null): Draft {
  if (!ov) return emptyDraft();
  return {
    title: ov.title || "",
    description: ov.description || "",
    focus: ov.focus || "",
    og_image: ov.og_image || "",
    noindex: !!ov.noindex,
  };
}

function draftsEqual(a: Draft, b: Draft): boolean {
  return (
    a.title === b.title &&
    a.description === b.description &&
    a.focus === b.focus &&
    a.og_image === b.og_image &&
    a.noindex === b.noindex
  );
}

/** Module cache so list dots share one site-content fetch. */
let seoMapCache: Promise<Record<string, string>> | null = null;
let seoMapValue: Record<string, string> | null = null;

export function invalidateCategorySeoCache() {
  seoMapCache = null;
  seoMapValue = null;
}

async function loadSeoMap(): Promise<Record<string, string>> {
  if (seoMapValue) return seoMapValue;
  if (!seoMapCache) {
    seoMapCache = adminRequest<Record<string, string>>("/api/site-content", undefined, {
      expectSuccess: false,
    }).then((res) => {
      const data = res.ok && res.data && typeof res.data === "object" ? res.data : {};
      seoMapValue = data;
      return data;
    });
  }
  return seoMapCache;
}

export function CategorySeoDot({
  categoryId,
  name,
  slug,
  description,
}: {
  categoryId: number;
  name: string;
  slug: string;
  description?: string;
}) {
  const [traffic, setTraffic] = useState<Traffic>("orange");
  const [custom, setCustom] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadSeoMap().then((map) => {
      if (cancelled) return;
      const ov = parseSeoOverride(map[seoCategoryKey(categoryId)]);
      setCustom(!!ov);
      const d = draftFromOverride(ov);
      const checks = analyzeSeo({
        kind: "product",
        focusKeyword: d.focus,
        seoTitleField: d.title || name,
        metaDescriptionField: d.description || description || "",
        slug,
        h1: name,
        bodyHtml: d.description || description || "",
        shortDescription: d.description || description || "",
        longDescription: "",
        otherFocusKeywords: [],
      });
      setTraffic(overallTraffic(checks));
    });
    return () => {
      cancelled = true;
    };
  }, [categoryId, name, slug, description]);

  return (
    <span title={custom ? `SEO ${traffic} (customised)` : `SEO ${traffic} (default)`} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span
        style={{
          display: "inline-block",
          width: 10,
          height: 10,
          borderRadius: "50%",
          background: DOT[traffic],
        }}
      />
    </span>
  );
}

type Props = {
  categoryId: number | null;
  categoryName: string;
  categorySlug: string;
  categoryDescription: string;
  /** Register saver so parent can call after category POST succeeds. */
  registerSave: (fn: (() => Promise<boolean>) | null) => void;
  onError: (message: string) => void;
};

export default function CategorySeoSection({
  categoryId,
  categoryName,
  categorySlug,
  categoryDescription,
  registerSave,
  onError,
}: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [saved, setSaved] = useState<Draft>(emptyDraft());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const dirty = !draftsEqual(draft, saved);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (categoryId == null) {
        await Promise.resolve();
        if (!cancelled) {
          setDraft(emptyDraft());
          setSaved(emptyDraft());
        }
        return;
      }
      invalidateCategorySeoCache();
      const map = await loadSeoMap();
      if (cancelled) return;
      const ov = parseSeoOverride(map[seoCategoryKey(categoryId)]);
      const d = draftFromOverride(ov);
      setDraft(d);
      setSaved(d);
    })();
    return () => {
      cancelled = true;
    };
  }, [categoryId]);

  const saveSeo = useCallback(async (): Promise<boolean> => {
    if (categoryId == null) return true;
    if (!dirty) return true;
    setBusy(true);
    const payload: SeoOverride = {};
    if (draft.title.trim()) payload.title = draft.title.trim();
    if (draft.description.trim()) payload.description = draft.description.trim();
    if (draft.focus.trim()) payload.focus = draft.focus.trim();
    if (draft.og_image.trim()) payload.og_image = draft.og_image.trim();
    if (draft.noindex) payload.noindex = true;
    const res = await adminRequest("/api/site-content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key: seoCategoryKey(categoryId),
        value: Object.keys(payload).length ? JSON.stringify(payload) : "",
      }),
    });
    setBusy(false);
    if (!res.ok) {
      onError(res.errorMessage || "Could not save category SEO.");
      return false;
    }
    invalidateCategorySeoCache();
    setSaved({ ...draft });
    return true;
  }, [categoryId, dirty, draft, onError]);

  useEffect(() => {
    registerSave(saveSeo);
    return () => {
      registerSave(null);
    };
  }, [registerSave, saveSeo]);

  const serpTitle = useMemo(
    () =>
      categorySerpTitle({
        name: categoryName,
        title: draft.title,
        description: draft.description,
        categoryDescription,
      }),
    [categoryName, draft, categoryDescription]
  );
  const serpDesc = useMemo(
    () =>
      categorySerpDescription({
        name: categoryName,
        title: draft.title,
        description: draft.description,
        categoryDescription,
      }),
    [categoryName, draft, categoryDescription]
  );

  const onReset = async () => {
    if (categoryId == null) return;
    setResetOpen(false);
    setBusy(true);
    const res = await adminRequest(
      `/api/site-content?key=${encodeURIComponent(seoCategoryKey(categoryId))}`,
      { method: "DELETE" }
    );
    setBusy(false);
    if (!res.ok) {
      onError(res.errorMessage || "Could not reset category SEO.");
      return;
    }
    invalidateCategorySeoCache();
    const cleared = emptyDraft();
    setDraft(cleared);
    setSaved(cleared);
  };

  if (categoryId == null) {
    return (
      <div style={{ marginTop: 12, fontSize: 12, color: "#888" }}>
        Save the category first to edit SEO.
      </div>
    );
  }

  return (
    <div data-category-seo-section="1" style={{ marginTop: 16, borderTop: "1px solid #E5E5E5", paddingTop: 12 }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          background: "none",
          border: "none",
          cursor: "pointer",
          fontWeight: 700,
          fontSize: 14,
          color: "#111",
          padding: 0,
        }}
      >
        {open ? "▼" : "▶"} SEO
      </button>
      {open && (
        <div style={{ marginTop: 12 }}>
          <p style={{ fontSize: 12, color: "#666", margin: "0 0 12px", lineHeight: 1.45 }}>
            SEO changes affect Google results — the SEO Supervisor will review all SEO changes together.
          </p>
          <div className="modal-field">
            <label>SEO title</label>
            <input
              value={draft.title}
              onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
              placeholder={`${categoryName} | …`}
              maxLength={70}
            />
          </div>
          <div className="modal-field">
            <label>Meta description</label>
            <textarea
              rows={3}
              value={draft.description}
              onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
              placeholder={
                categoryDescription.trim() ||
                `Shop ${categoryName} at …`
              }
              maxLength={200}
            />
          </div>
          <div className="modal-field">
            <label>Focus keyphrase</label>
            <input
              value={draft.focus}
              onChange={(e) => setDraft((p) => ({ ...p, focus: e.target.value }))}
              maxLength={60}
              placeholder="Analysis only"
            />
          </div>
          <div className="modal-field">
            <label>Social image</label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                style={{ flex: 1, minWidth: 160 }}
                value={draft.og_image}
                onChange={(e) => setDraft((p) => ({ ...p, og_image: e.target.value }))}
                placeholder="https://… or /path"
              />
              <button type="button" className="action-btn btn-view" onClick={() => setPickerOpen(true)}>
                Media library
              </button>
            </div>
          </div>
          <div className="modal-field" style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
            <input
              type="checkbox"
              id="cat-seo-noindex"
              checked={draft.noindex}
              onChange={(e) => setDraft((p) => ({ ...p, noindex: e.target.checked }))}
            />
            <label htmlFor="cat-seo-noindex" style={{ margin: 0 }}>
              Hide from search engines
              {draft.noindex && (
                <div style={{ color: "#DC2626", fontSize: 12, marginTop: 4, fontWeight: 600 }}>
                  This page will disappear from Google and from the sitemap
                </div>
              )}
            </label>
          </div>

          <div
            style={{
              margin: "12px 0",
              padding: 12,
              background: "#F8F8F8",
              borderRadius: 8,
              border: "1px solid #E5E5E5",
            }}
          >
            <div style={{ fontSize: 11, color: "#888", marginBottom: 4 }}>SERP preview</div>
            <div style={{ color: "#1a0dab", fontSize: 16 }}>{serpTitle}</div>
            <div style={{ color: "#006621", fontSize: 12 }}>
              {SITE_URL}/category/{categorySlug}
            </div>
            <div style={{ color: "#545454", fontSize: 12, marginTop: 4 }}>{serpDesc}</div>
          </div>

          <SeoPanel
            kind="product"
            values={{
              seo_title: draft.title,
              meta_description: draft.description,
              focus_keyword: draft.focus,
              name: categoryName,
              slug: categorySlug,
              short_description: draft.description || categoryDescription,
              full_description: "",
            }}
            onChange={(patch) => {
              setDraft((p) => ({
                ...p,
                title: patch.seo_title !== undefined ? patch.seo_title : p.title,
                description:
                  patch.meta_description !== undefined ? patch.meta_description : p.description,
                focus: patch.focus_keyword !== undefined ? patch.focus_keyword : p.focus,
              }));
            }}
            otherFocusKeywords={[]}
          />

          <button
            type="button"
            className="action-btn btn-delete"
            style={{ marginTop: 8 }}
            disabled={busy}
            onClick={() => setResetOpen(true)}
          >
            Reset SEO to default
          </button>
        </div>
      )}

      <MediaPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(asset) => {
          setDraft((p) => ({ ...p, og_image: asset.url }));
          setPickerOpen(false);
        }}
      />
      <ConfirmDialog
        open={resetOpen}
        title="Reset category SEO?"
        message="Clears the custom SEO for this category."
        confirmLabel="Reset"
        tone="danger"
        onConfirm={() => {
          void onReset();
        }}
        onCancel={() => setResetOpen(false)}
      />
    </div>
  );
}
