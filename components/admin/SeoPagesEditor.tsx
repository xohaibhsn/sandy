"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminRequest } from "@/lib/adminRequest";
import { analyzeSeo, overallTraffic, type Traffic } from "@/lib/seoAnalysis";
import {
  pageSerpDescription,
  pageSerpTitle,
} from "@/lib/seoMetadata";
import {
  SEO_PAGE_IDS,
  SEO_PAGE_LABEL,
  SEO_PAGE_PATH,
  defaultPageMetadata,
  parseSeoOverride,
  seoPageKey,
  type SeoOverride,
  type SeoPageId,
} from "@/lib/seoOverrides";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import SeoPanel from "./SeoPanel";
import StickySaveBar from "./StickySaveBar";
import ConfirmDialog from "./ConfirmDialog";
import MediaPickerModal from "./MediaPickerModal";
import AdminBanner from "./AdminBanner";

const DOT: Record<Traffic, string> = {
  green: "#166534",
  orange: "#9A3412",
  red: "#B91C1C",
};

const HOME_DEFAULT_TITLE = `${SITE_NAME} — Quality products, delivered across Pakistan`;
const HOME_DEFAULT_DESC =
  "Handpicked quality, authentic products, fast delivery. Shop accessories, gadgets and everyday essentials at S&Y.";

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

function defaultDescriptionFor(pageId: Exclude<SeoPageId, "home">): string {
  const meta = defaultPageMetadata(pageId);
  return String(meta.description || "");
}

function trafficForPage(
  pageId: SeoPageId,
  draft: Draft,
  homeMeta: { title: string; description: string }
): Traffic {
  const titleField =
    pageId === "home" ? homeMeta.title || HOME_DEFAULT_TITLE : draft.title;
  const descField =
    pageId === "home" ? homeMeta.description || HOME_DEFAULT_DESC : draft.description;
  const path = SEO_PAGE_PATH[pageId];
  const slug = path === "/" ? "home" : path.replace(/^\//, "");
  const checks = analyzeSeo({
    kind: "product",
    focusKeyword: draft.focus,
    seoTitleField: titleField,
    metaDescriptionField: descField,
    slug,
    h1: SEO_PAGE_LABEL[pageId],
    bodyHtml: descField,
    shortDescription: descField,
    longDescription: "",
    otherFocusKeywords: [],
  });
  return overallTraffic(checks);
}

export default function SeoPagesEditor() {
  const [content, setContent] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<SeoPageId | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [saved, setSaved] = useState<Draft>(emptyDraft());
  const [homeMeta, setHomeMeta] = useState({ title: "", description: "" });
  const [homeMetaSaved, setHomeMetaSaved] = useState({ title: "", description: "" });
  const [loadError, setLoadError] = useState("");
  const [banner, setBanner] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const dirty = useMemo(() => {
    if (!selected) return false;
    if (selected === "home") {
      return (
        !draftsEqual(draft, saved) ||
        homeMeta.title !== homeMetaSaved.title ||
        homeMeta.description !== homeMetaSaved.description
      );
    }
    return !draftsEqual(draft, saved);
  }, [selected, draft, saved, homeMeta, homeMetaSaved]);

  const applyLoaded = useCallback((map: Record<string, string>, pageId: SeoPageId) => {
    const ov = parseSeoOverride(map[seoPageKey(pageId)]);
    const d = draftFromOverride(ov);
    setDraft(d);
    setSaved(d);
    if (pageId === "home") {
      const hm = {
        title: (map.home_meta_title || "").trim(),
        description: (map.home_meta_description || "").trim(),
      };
      setHomeMeta(hm);
      setHomeMetaSaved(hm);
    }
  }, []);

  const load = useCallback(async () => {
    setLoadError("");
    const res = await adminRequest<Record<string, string>>("/api/site-content", undefined, {
      expectSuccess: false,
    });
    if (!res.ok || !res.data || typeof res.data !== "object") {
      setLoadError(res.errorMessage || "Could not load SEO settings.");
      return;
    }
    setContent(res.data);
    if (selected) applyLoaded(res.data, selected);
  }, [applyLoaded, selected]);

  useEffect(() => {
    let cancelled = false;
    adminRequest<Record<string, string>>("/api/site-content", undefined, {
      expectSuccess: false,
    }).then((res) => {
      if (cancelled) return;
      if (!res.ok || !res.data || typeof res.data !== "object") {
        setLoadError(res.errorMessage || "Could not load SEO settings.");
        return;
      }
      setContent(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const openPage = (pageId: SeoPageId) => {
    if (dirty) {
      setBanner("Save or cancel unsaved changes before switching pages.");
      return;
    }
    setSelected(pageId);
    setBanner("");
    setNotice("");
    applyLoaded(content, pageId);
  };

  const hasCustom = (pageId: SeoPageId): boolean => {
    if (parseSeoOverride(content[seoPageKey(pageId)])) return true;
    if (pageId === "home") {
      return !!(content.home_meta_title || "").trim() || !!(content.home_meta_description || "").trim();
    }
    return false;
  };

  const placeholders = useMemo(() => {
    if (!selected) return { title: "", description: "" };
    if (selected === "home") {
      return { title: HOME_DEFAULT_TITLE, description: HOME_DEFAULT_DESC };
    }
    const meta = defaultPageMetadata(selected);
    return {
      title: String(meta.title || ""),
      description: String(meta.description || ""),
    };
  }, [selected]);

  const serpTitle = useMemo(() => {
    if (!selected) return "";
    if (selected === "home") {
      return homeMeta.title.trim() || HOME_DEFAULT_TITLE;
    }
    return pageSerpTitle({
      pageId: selected,
      title: draft.title,
      description: draft.description,
      defaultDescription: defaultDescriptionFor(selected),
    });
  }, [selected, draft, homeMeta]);

  const serpDesc = useMemo(() => {
    if (!selected) return "";
    if (selected === "home") {
      return homeMeta.description.trim() || HOME_DEFAULT_DESC;
    }
    return pageSerpDescription({
      pageId: selected,
      title: draft.title,
      description: draft.description,
      defaultDescription: defaultDescriptionFor(selected),
    });
  }, [selected, draft, homeMeta]);

  const onSave = async () => {
    if (!selected) return;
    setBusy(true);
    setBanner("");
    setNotice("");

    const updates: { key: string; value: string }[] = [];

    if (selected === "home") {
      updates.push({ key: "home_meta_title", value: homeMeta.title.trim() });
      updates.push({ key: "home_meta_description", value: homeMeta.description.trim() });
      const payload: SeoOverride = {};
      if (draft.focus.trim()) payload.focus = draft.focus.trim();
      if (draft.og_image.trim()) payload.og_image = draft.og_image.trim();
      updates.push({
        key: seoPageKey("home"),
        value: Object.keys(payload).length ? JSON.stringify(payload) : "",
      });
    } else {
      const payload: SeoOverride = {};
      if (draft.title.trim()) payload.title = draft.title.trim();
      if (draft.description.trim()) payload.description = draft.description.trim();
      if (draft.focus.trim()) payload.focus = draft.focus.trim();
      if (draft.og_image.trim()) payload.og_image = draft.og_image.trim();
      if (draft.noindex) payload.noindex = true;
      updates.push({
        key: seoPageKey(selected),
        value: Object.keys(payload).length ? JSON.stringify(payload) : "",
      });
    }

    const res = await adminRequest("/api/site-content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ updates }),
    });
    setBusy(false);
    if (!res.ok) {
      setBanner(res.errorMessage || "Could not save SEO settings.");
      return;
    }
    const nextContent = { ...content };
    for (const u of updates) nextContent[u.key] = u.value;
    setContent(nextContent);
    setSaved({ ...draft });
    if (selected === "home") setHomeMetaSaved({ ...homeMeta });
    setNotice("SEO settings saved.");
  };

  const onCancel = () => {
    setDraft({ ...saved });
    setHomeMeta({ ...homeMetaSaved });
    setBanner("");
    setNotice("");
  };

  const onResetConfirm = async () => {
    if (!selected) return;
    setResetOpen(false);
    setBusy(true);
    setBanner("");
    const key = seoPageKey(selected);
    const res = await adminRequest(`/api/site-content?key=${encodeURIComponent(key)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      setBusy(false);
      setBanner(res.errorMessage || "Could not reset SEO settings.");
      return;
    }
    if (selected === "home") {
      const homeRes = await adminRequest("/api/site-content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          updates: [
            { key: "home_meta_title", value: "" },
            { key: "home_meta_description", value: "" },
          ],
        }),
      });
      if (!homeRes.ok) {
        setBusy(false);
        setBanner(homeRes.errorMessage || "Could not clear home meta fields.");
        return;
      }
    }
    setBusy(false);
    const next = { ...content, [key]: "" };
    if (selected === "home") {
      next.home_meta_title = "";
      next.home_meta_description = "";
      setHomeMeta({ title: "", description: "" });
      setHomeMetaSaved({ title: "", description: "" });
    }
    setContent(next);
    const cleared = emptyDraft();
    setDraft(cleared);
    setSaved(cleared);
    setNotice("Reset to default.");
  };

  return (
    <div className="section-card" data-seo-pages-editor="1">
      <div className="section-header">
        <div className="section-title">SEO: Pages</div>
      </div>
      <p style={{ fontSize: 13, color: "#666", margin: "0 0 16px", lineHeight: 1.5 }}>
        SEO changes affect Google results — the SEO Supervisor will review all SEO changes together.
      </p>
      {loadError && <AdminBanner message={loadError} tone="error" onRetry={() => { void load(); }} />}
      {banner && <AdminBanner message={banner} tone="error" />}
      {notice && (
        <div
          style={{
            marginBottom: 12,
            padding: "10px 14px",
            background: "rgba(22,163,74,0.1)",
            border: "1px solid rgba(22,163,74,0.3)",
            borderRadius: 8,
            fontSize: 13,
            color: "#16A34A",
          }}
        >
          {notice}
        </div>
      )}

      {!selected && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SEO</th>
                <th>Page</th>
                <th>Path</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {SEO_PAGE_IDS.map((id) => {
                const ov = parseSeoOverride(content[seoPageKey(id)]);
                const d = draftFromOverride(ov);
                const hm = {
                  title: (content.home_meta_title || "").trim(),
                  description: (content.home_meta_description || "").trim(),
                };
                const traffic = trafficForPage(id, d, hm);
                return (
                  <tr key={id}>
                    <td>
                      <span
                        title={traffic}
                        style={{
                          display: "inline-block",
                          width: 10,
                          height: 10,
                          borderRadius: "50%",
                          background: DOT[traffic],
                        }}
                      />
                    </td>
                    <td style={{ fontWeight: 600 }}>{SEO_PAGE_LABEL[id]}</td>
                    <td style={{ fontSize: 12, color: "#888" }}>{SEO_PAGE_PATH[id]}</td>
                    <td style={{ fontSize: 12 }}>{hasCustom(id) ? "customised" : "default"}</td>
                    <td>
                      <button type="button" className="action-btn btn-edit" onClick={() => openPage(id)}>
                        Edit SEO
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div>
          <button
            type="button"
            className="action-btn btn-view"
            style={{ marginBottom: 16 }}
            onClick={() => {
              if (dirty) {
                setBanner("Save or cancel unsaved changes before going back.");
                return;
              }
              setSelected(null);
              setBanner("");
              setNotice("");
            }}
          >
            ← All pages
          </button>
          <h3 style={{ margin: "0 0 12px", fontSize: 16 }}>
            {SEO_PAGE_LABEL[selected]}{" "}
            <span style={{ fontWeight: 400, color: "#888", fontSize: 13 }}>{SEO_PAGE_PATH[selected]}</span>
          </h3>

          {selected === "home" ? (
            <>
              <div className="modal-field">
                <label>SEO title (home_meta_title)</label>
                <input
                  value={homeMeta.title}
                  onChange={(e) => setHomeMeta((p) => ({ ...p, title: e.target.value }))}
                  placeholder={placeholders.title}
                  maxLength={120}
                />
                <div style={{ fontSize: 11, color: "#888", marginTop: 4 }}>
                  Stored in the existing home_meta_title key — not in seo_page_home.
                </div>
              </div>
              <div className="modal-field">
                <label>Meta description (home_meta_description)</label>
                <textarea
                  rows={3}
                  value={homeMeta.description}
                  onChange={(e) => setHomeMeta((p) => ({ ...p, description: e.target.value }))}
                  placeholder={placeholders.description}
                  maxLength={300}
                />
              </div>
            </>
          ) : (
            <>
              <div className="modal-field">
                <label>SEO title</label>
                <input
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  placeholder={placeholders.title}
                  maxLength={70}
                />
              </div>
              <div className="modal-field">
                <label>Meta description</label>
                <textarea
                  rows={3}
                  value={draft.description}
                  onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
                  placeholder={placeholders.description}
                  maxLength={200}
                />
              </div>
            </>
          )}

          <div className="modal-field">
            <label>Focus keyphrase</label>
            <input
              value={draft.focus}
              onChange={(e) => setDraft((p) => ({ ...p, focus: e.target.value }))}
              placeholder="Analysis only — never shown on the site"
              maxLength={60}
            />
          </div>

          <div className="modal-field">
            <label>Social image</label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <input
                style={{ flex: 1, minWidth: 200 }}
                value={draft.og_image}
                onChange={(e) => setDraft((p) => ({ ...p, og_image: e.target.value }))}
                placeholder="https://… or /path"
              />
              <button type="button" className="action-btn btn-view" onClick={() => setPickerOpen(true)}>
                Media library
              </button>
              {draft.og_image && (
                <button
                  type="button"
                  style={{ background: "none", border: "none", color: "#DC2626", cursor: "pointer" }}
                  onClick={() => setDraft((p) => ({ ...p, og_image: "" }))}
                >
                  Clear
                </button>
              )}
            </div>
            {draft.og_image ? (
              <div
                role="img"
                aria-label="Social image preview"
                style={{
                  marginTop: 8,
                  width: 240,
                  height: 120,
                  borderRadius: 8,
                  backgroundImage: `url(${draft.og_image.startsWith("/") ? `${SITE_URL}${draft.og_image}` : draft.og_image})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              />
            ) : null}
          </div>

          {selected !== "home" && (
            <div className="modal-field" style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
              <input
                type="checkbox"
                id="seo-noindex"
                checked={draft.noindex}
                onChange={(e) => setDraft((p) => ({ ...p, noindex: e.target.checked }))}
              />
              <label htmlFor="seo-noindex" style={{ margin: 0 }}>
                Hide from search engines
                {draft.noindex && (
                  <div style={{ color: "#DC2626", fontSize: 12, marginTop: 4, fontWeight: 600 }}>
                    This page will disappear from Google and from the sitemap
                  </div>
                )}
              </label>
            </div>
          )}

          <div
            style={{
              margin: "16px 0",
              padding: 14,
              background: "#F8F8F8",
              borderRadius: 8,
              border: "1px solid #E5E5E5",
            }}
          >
            <div style={{ fontSize: 11, color: "#888", marginBottom: 6 }}>SERP preview (live)</div>
            <div style={{ color: "#1a0dab", fontSize: 18, lineHeight: 1.3 }}>{serpTitle}</div>
            <div style={{ color: "#006621", fontSize: 13, marginTop: 2 }}>
              {SITE_URL}
              {SEO_PAGE_PATH[selected] === "/" ? "" : SEO_PAGE_PATH[selected]}
            </div>
            <div style={{ color: "#545454", fontSize: 13, marginTop: 4 }}>{serpDesc}</div>
          </div>

          <SeoPanel
            kind="product"
            values={{
              seo_title: selected === "home" ? homeMeta.title : draft.title,
              meta_description: selected === "home" ? homeMeta.description : draft.description,
              focus_keyword: draft.focus,
              name: SEO_PAGE_LABEL[selected],
              slug: SEO_PAGE_PATH[selected] === "/" ? "home" : SEO_PAGE_PATH[selected].replace(/^\//, ""),
              short_description: selected === "home" ? homeMeta.description : draft.description,
              full_description: "",
            }}
            onChange={(patch) => {
              if (selected === "home") {
                setHomeMeta((p) => ({
                  title: patch.seo_title !== undefined ? patch.seo_title : p.title,
                  description:
                    patch.meta_description !== undefined ? patch.meta_description : p.description,
                }));
              } else {
                setDraft((p) => ({
                  ...p,
                  title: patch.seo_title !== undefined ? patch.seo_title : p.title,
                  description:
                    patch.meta_description !== undefined ? patch.meta_description : p.description,
                }));
              }
              if (patch.focus_keyword !== undefined) {
                setDraft((p) => ({ ...p, focus: patch.focus_keyword || "" }));
              }
            }}
            otherFocusKeywords={[]}
          />

          <div style={{ marginTop: 12 }}>
            <button
              type="button"
              className="action-btn btn-delete"
              onClick={() => setResetOpen(true)}
              disabled={busy}
            >
              Reset to default
            </button>
          </div>

          <StickySaveBar
            dirty={dirty}
            saving={busy}
            saveLabel="Save SEO"
            onSave={() => {
              void onSave();
            }}
            onCancel={onCancel}
            viewHref={`${SITE_URL}${SEO_PAGE_PATH[selected] === "/" ? "" : SEO_PAGE_PATH[selected]}`}
          />
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        title="Reset to default?"
        message="This clears the custom SEO for this page. Google will see today's default title and description again."
        confirmLabel="Reset"
        tone="danger"
        onConfirm={() => {
          void onResetConfirm();
        }}
        onCancel={() => setResetOpen(false)}
      />
      <MediaPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(asset) => {
          setDraft((p) => ({ ...p, og_image: asset.url }));
          setPickerOpen(false);
        }}
      />
    </div>
  );
}
