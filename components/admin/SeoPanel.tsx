"use client";

import { useMemo, useState } from "react";
import {
  analyzeReadability,
  analyzeSeo,
  buildSerpPreview,
  overallTraffic,
  type Traffic,
} from "@/lib/seoAnalysis";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const DOT: Record<Traffic, string> = {
  green: "#166534",
  orange: "#9A3412",
  red: "#B91C1C",
};

function ellipsis(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, Math.max(0, max - 1)).trimEnd() + "…";
}

function TrafficDot({ traffic, label }: { traffic: Traffic; label: string }) {
  return (
    <span
      title={label}
      aria-label={`${label}: ${traffic}`}
      style={{
        display: "inline-block",
        width: 10,
        height: 10,
        borderRadius: "50%",
        background: DOT[traffic],
        marginRight: 8,
        flexShrink: 0,
      }}
    />
  );
}

export type SeoPanelProductValues = {
  seo_title: string;
  meta_description: string;
  focus_keyword: string;
  name: string;
  slug: string;
  short_description: string;
  full_description: string;
};

export type SeoPanelBlogValues = {
  meta_title: string;
  meta_description: string;
  focus_keyword: string;
  canonical_url: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
};

type ProductProps = {
  kind: "product";
  values: SeoPanelProductValues;
  onChange: (patch: Partial<SeoPanelProductValues>) => void;
  otherFocusKeywords: string[];
};

type BlogProps = {
  kind: "blog";
  values: SeoPanelBlogValues;
  onChange: (patch: Partial<SeoPanelBlogValues>) => void;
  otherFocusKeywords: string[];
};

export default function SeoPanel(props: ProductProps | BlogProps) {
  const [tab, setTab] = useState<"seo" | "readability">("seo");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");

  const analysisInput = useMemo(() => {
    if (props.kind === "product") {
      const v = props.values;
      return {
        kind: "product" as const,
        focusKeyword: v.focus_keyword,
        seoTitleField: v.seo_title,
        metaDescriptionField: v.meta_description,
        slug: v.slug,
        h1: v.name,
        bodyHtml: `${v.short_description || ""}\n${v.full_description || ""}`,
        shortDescription: v.short_description || "",
        longDescription: v.full_description || "",
        otherFocusKeywords: props.otherFocusKeywords,
      };
    }
    const v = props.values;
    return {
      kind: "blog" as const,
      focusKeyword: v.focus_keyword,
      seoTitleField: v.meta_title,
      metaDescriptionField: v.meta_description,
      slug: v.slug,
      h1: v.title,
      bodyHtml: v.content || v.excerpt || "",
      excerpt: v.excerpt || "",
      otherFocusKeywords: props.otherFocusKeywords,
    };
  }, [props]);

  const preview = useMemo(() => buildSerpPreview(analysisInput), [analysisInput]);
  const seoChecks = useMemo(() => analyzeSeo(analysisInput), [analysisInput]);
  const readability = useMemo(
    () => analyzeReadability(analysisInput.bodyHtml),
    [analysisInput.bodyHtml]
  );
  const seoOverall = overallTraffic(seoChecks);
  const readOverall = overallTraffic(readability.checks);

  const titleMax = device === "desktop" ? 60 : 60;
  const descMax = device === "desktop" ? 155 : 120;

  const titlePlaceholder =
    props.kind === "product"
      ? `Auto: "${props.values.name || "Product Name"} | ${SITE_NAME}"`
      : `Auto: "${props.values.title || "Post title"} | ${SITE_NAME} Blog"`;

  const descPlaceholder =
    props.kind === "product"
      ? "Auto: short description / description used if empty (max 180)"
      : "Auto: excerpt used if empty (max 180)";

  const titleLen =
    props.kind === "product" ? props.values.seo_title.length : props.values.meta_title.length;
  const metaLen = props.values.meta_description.length;

  return (
    <div
      className="seo-box"
      data-seo-panel={props.kind}
      style={{ background: "#F9F9F9", border: "1px solid #E5E5E5", color: "#111111" }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <div className="seo-box-title" style={{ color: "#666666", marginBottom: 0 }}>
          SEO
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center", fontSize: 12, color: "#111111" }}>
          <span style={{ display: "inline-flex", alignItems: "center" }}>
            <TrafficDot traffic={seoOverall} label="SEO" />
            SEO
          </span>
          <span style={{ display: "inline-flex", alignItems: "center" }}>
            <TrafficDot traffic={readOverall} label="Readability" />
            Readability
          </span>
        </div>
      </div>

      {/* SERP preview */}
      <div
        style={{
          background: "#FFFFFF",
          border: "1px solid #E5E5E5",
          borderRadius: 8,
          padding: 12,
          marginBottom: 14,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
          <span style={{ fontSize: 11, letterSpacing: 1.5, textTransform: "uppercase", color: "#666666", fontWeight: 600 }}>
            Google preview
          </span>
          <div style={{ display: "flex", gap: 6 }}>
            {(["desktop", "mobile"] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDevice(d)}
                style={{
                  fontSize: 12,
                  padding: "4px 10px",
                  borderRadius: 6,
                  border: "1px solid #E5E5E5",
                  background: device === d ? "#111111" : "#FFFFFF",
                  color: device === d ? "#FFFFFF" : "#111111",
                  cursor: "pointer",
                }}
              >
                {d === "desktop" ? "Desktop" : "Mobile"}
              </button>
            ))}
          </div>
        </div>
        <div style={{ maxWidth: device === "desktop" ? "100%" : 320 }}>
          <div style={{ fontSize: 14, color: "#0B57D0", lineHeight: 1.3, marginBottom: 2 }}>
            {ellipsis(preview.title, titleMax) || "—"}
          </div>
          <div style={{ fontSize: 12, color: "#006621", marginBottom: 2 }}>
            {SITE_URL.replace(/^https?:\/\//, "")}/
            {props.kind === "product" ? "products" : "blog"}/
            {props.values.slug || "…"}
          </div>
          <div style={{ fontSize: 13, color: "#4D5156", lineHeight: 1.4 }}>
            {ellipsis(preview.description, descMax) || "—"}
          </div>
        </div>
      </div>

      {/* Fields */}
      {props.kind === "product" ? (
        <>
          <div className="modal-field">
            <label style={{ display: "flex", justifyContent: "space-between", color: "#666666" }}>
              SEO Title{" "}
              <span style={{ fontSize: 11, color: titleLen > 55 ? "#B91C1C" : titleLen > 40 ? "#166534" : "#666666" }}>
                {titleLen}/60
              </span>
            </label>
            <input
              placeholder={titlePlaceholder}
              maxLength={60}
              value={props.values.seo_title}
              onChange={(e) => props.onChange({ seo_title: e.target.value })}
            />
            <div style={{ background: "#E5E5E5", width: "100%", height: 4, borderRadius: 2, marginTop: 6 }}>
              <div
                style={{
                  width: `${Math.min(100, (titleLen / 60) * 100)}%`,
                  height: 4,
                  borderRadius: 2,
                  background: titleLen > 55 ? "#B91C1C" : titleLen > 40 ? "#166534" : "#5B21B6",
                }}
              />
            </div>
          </div>
          <div className="modal-field">
            <label style={{ display: "flex", justifyContent: "space-between", color: "#666666" }}>
              Meta Description{" "}
              <span style={{ fontSize: 11, color: metaLen >= 175 ? "#B91C1C" : metaLen >= 140 ? "#166534" : "#666666" }}>
                {metaLen}/180
              </span>
            </label>
            <textarea
              rows={2}
              placeholder={descPlaceholder}
              maxLength={180}
              value={props.values.meta_description}
              onChange={(e) => props.onChange({ meta_description: e.target.value })}
              style={{ resize: "none" }}
            />
            <div style={{ background: "#E5E5E5", width: "100%", height: 4, borderRadius: 2, marginTop: 6 }}>
              <div
                style={{
                  width: `${Math.min(100, (metaLen / 180) * 100)}%`,
                  height: 4,
                  borderRadius: 2,
                  background: metaLen >= 175 ? "#B91C1C" : metaLen >= 140 ? "#166534" : "#5B21B6",
                }}
              />
            </div>
          </div>
          <div className="modal-field" style={{ marginBottom: 12 }}>
            <label style={{ color: "#666666" }}>Focus keyphrase</label>
            <input
              placeholder="e.g. phone case pakistan"
              value={props.values.focus_keyword}
              onChange={(e) => props.onChange({ focus_keyword: e.target.value })}
            />
          </div>
        </>
      ) : (
        <>
          <div className="modal-field">
            <label style={{ display: "flex", justifyContent: "space-between", color: "#666666" }}>
              Meta Title{" "}
              <span style={{ fontSize: 11, color: titleLen > 55 ? "#B91C1C" : titleLen > 40 ? "#166534" : "#666666" }}>
                {titleLen}/60
              </span>
            </label>
            <input
              placeholder={titlePlaceholder}
              maxLength={60}
              value={props.values.meta_title}
              onChange={(e) => props.onChange({ meta_title: e.target.value })}
            />
          </div>
          <div className="modal-field">
            <label style={{ display: "flex", justifyContent: "space-between", color: "#666666" }}>
              Meta Description{" "}
              <span style={{ fontSize: 11, color: metaLen >= 175 ? "#B91C1C" : metaLen >= 140 ? "#166534" : "#666666" }}>
                {metaLen}/180
              </span>
            </label>
            <textarea
              rows={2}
              placeholder={descPlaceholder}
              value={props.values.meta_description}
              onChange={(e) => props.onChange({ meta_description: e.target.value.slice(0, 180) })}
              style={{ resize: "none" }}
            />
          </div>
          <div className="modal-field">
            <label style={{ color: "#666666" }}>Focus keyphrase</label>
            <input
              placeholder="e.g. accessories pakistan"
              value={props.values.focus_keyword}
              onChange={(e) => props.onChange({ focus_keyword: e.target.value })}
            />
          </div>
          <div className="modal-field" style={{ marginBottom: 12 }}>
            <label style={{ color: "#666666" }}>Canonical URL</label>
            <input
              placeholder={`${SITE_URL}/blog/${props.values.slug || "post-slug"}`}
              value={props.values.canonical_url}
              onChange={(e) => props.onChange({ canonical_url: e.target.value })}
            />
            <div style={{ fontSize: 11, color: "#666666", marginTop: 3 }}>
              Leave empty to auto-generate from slug
            </div>
          </div>
        </>
      )}

      {/* Tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        {(["seo", "readability"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            style={{
              fontSize: 12,
              padding: "6px 12px",
              borderRadius: 6,
              border: "1px solid #E5E5E5",
              background: tab === t ? "#111111" : "#FFFFFF",
              color: tab === t ? "#FFFFFF" : "#111111",
              cursor: "pointer",
            }}
          >
            {t === "seo" ? "SEO" : "Readability"}
          </button>
        ))}
      </div>

      {tab === "seo" ? (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {seoChecks.map((c) => (
            <li
              key={c.id}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 4,
                marginBottom: 8,
                fontSize: 13,
                color: "#111111",
                lineHeight: 1.35,
              }}
            >
              <TrafficDot traffic={c.traffic} label={c.label} />
              <span>
                <strong style={{ fontWeight: 600 }}>{c.label}:</strong> {c.message}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div>
          <p style={{ fontSize: 12, color: "#666666", marginTop: 0 }}>{readability.englishOnlyNote}</p>
          {readability.flesch != null && (
            <p style={{ fontSize: 13, color: "#111111" }}>
              Flesch reading ease: <strong>{readability.flesch}</strong> (info only)
            </p>
          )}
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {readability.checks.map((c) => (
              <li
                key={c.id}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 4,
                  marginBottom: 8,
                  fontSize: 13,
                  color: "#111111",
                  lineHeight: 1.35,
                }}
              >
                <TrafficDot traffic={c.traffic} label={c.label} />
                <span>
                  <strong style={{ fontWeight: 600 }}>{c.label}:</strong> {c.message}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
