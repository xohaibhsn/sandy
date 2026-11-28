"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminRequest } from "@/lib/adminRequest";
import {
  THEME_PRESETS,
  buildBrandTokens,
  buildDarkTokens,
  contrastRatio,
  isValidHex,
  normalizeDarkMode,
  type DarkModeSetting,
  type ThemePreset,
} from "@/lib/theme";
import AdminBanner from "./AdminBanner";

/**
 * Storefront brand colour (THEME-02) + dark mode (THEME-03) — super_admin only.
 * Parent gates rendering; API enforces site_content:write_branding via SUPER_ADMIN_ONLY keys.
 * Load: GET /api/site-content (expectSuccess:false). Save: POST /api/site-content { updates }.
 * Admin / email / print colours are unaffected.
 */

type FormState = {
  preset: ThemePreset;
  customHex: string;
  darkMode: DarkModeSetting;
};

const PRESET_CARDS: { id: ThemePreset; label: string; swatch: string }[] = [
  { id: "purple", label: "Purple (current default)", swatch: THEME_PRESETS.purple.brand },
  { id: "green", label: "Green", swatch: THEME_PRESETS.green.brand },
  { id: "navy", label: "Navy", swatch: THEME_PRESETS.navy.brand },
  { id: "custom", label: "Custom", swatch: "#888888" },
];

function normalizeHexInput(raw: string): string {
  let s = raw.trim();
  if (!s.startsWith("#")) s = `#${s}`;
  return s.toUpperCase();
}

export default function ThemeSettingsPanel() {
  const [form, setForm] = useState<FormState | null>(null);
  const [loadError, setLoadError] = useState("");
  const [banner, setBanner] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const applyFromContent = useCallback((content: Record<string, string>) => {
    const rawPreset = String(content.theme_preset ?? "")
      .trim()
      .toLowerCase();
    const preset: ThemePreset =
      rawPreset === "green" || rawPreset === "navy" || rawPreset === "custom"
        ? rawPreset
        : "purple";
    const hex = String(content.theme_brand_hex ?? "").trim().toUpperCase() || "#0E7490";
    const darkMode = normalizeDarkMode(content.theme_dark_mode);
    setForm({
      preset,
      customHex: isValidHex(hex) ? hex : "#0E7490",
      darkMode,
    });
  }, []);

  const load = useCallback(async () => {
    setLoadError("");
    const res = await adminRequest<Record<string, string>>("/api/site-content", undefined, {
      expectSuccess: false,
    });
    if (!res.ok || !res.data || typeof res.data !== "object") {
      setLoadError(res.errorMessage || "Could not load theme settings.");
      return;
    }
    applyFromContent(res.data);
  }, [applyFromContent]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const res = await adminRequest<Record<string, string>>("/api/site-content", undefined, {
        expectSuccess: false,
      });
      if (cancelled) return;
      if (!res.ok || !res.data || typeof res.data !== "object") {
        setLoadError(res.errorMessage || "Could not load theme settings.");
        return;
      }
      applyFromContent(res.data);
    })();
    return () => {
      cancelled = true;
    };
  }, [applyFromContent]);

  const preview = useMemo(() => {
    if (!form) return null;
    const hex = form.preset === "custom" ? form.customHex : undefined;
    const built = buildBrandTokens(form.preset, hex);
    if (form.preset === "purple") {
      return { tokens: THEME_PRESETS.purple, error: undefined as string | undefined };
    }
    if (built.tokens) return { tokens: built.tokens, error: undefined as string | undefined };
    // Fall back to purple tokens for preview box only when invalid; Save stays disabled.
    return {
      tokens: THEME_PRESETS.purple,
      error: built.error || "Invalid custom colour",
    };
  }, [form]);

  const contrast = useMemo(() => {
    if (!form || !preview) return null;
    const brand =
      form.preset === "custom" && isValidHex(form.customHex)
        ? form.customHex
        : preview.tokens.brand;
    const ratio = contrastRatio("#FFFFFF", brand);
    return { ratio, ok: ratio >= 4.5 };
  }, [form, preview]);

  const canSave = useMemo(() => {
    if (!form || busy) return false;
    if (form.preset === "purple" || form.preset === "green" || form.preset === "navy") return true;
    if (!isValidHex(form.customHex)) return false;
    return contrastRatio("#FFFFFF", form.customHex) >= 4.5;
  }, [form, busy]);

  const save = async () => {
    if (!form || !canSave) return;
    setBanner("");
    setNotice("");
    setBusy(true);
    const hexValue =
      form.preset === "custom" ? form.customHex.toUpperCase() : form.customHex || "";
    const res = await adminRequest("/api/site-content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        updates: [
          { key: "theme_preset", value: form.preset },
          { key: "theme_brand_hex", value: form.preset === "custom" ? hexValue : "" },
          { key: "theme_dark_mode", value: form.darkMode },
        ],
      }),
    });
    setBusy(false);
    if (!res.ok) {
      setBanner(res.errorMessage || "Could not save theme settings.");
      return;
    }
    setNotice("Theme saved. Storefront will use the new brand colour.");
    await load();
  };

  const darkPreview = useMemo(() => {
    if (!form || !preview) return null;
    return buildDarkTokens(preview.tokens);
  }, [form, preview]);

  return (
    <div className="section-card" style={{ marginBottom: 20 }} data-theme-settings-panel="1">
      <div className="section-header">
        <h3>Theme</h3>
      </div>
      <div style={{ padding: "16px 20px" }}>
        {loadError && (
          <AdminBanner
            message={loadError}
            tone="error"
            onRetry={() => {
              void load();
            }}
          />
        )}
        {banner && <AdminBanner message={banner} tone="error" />}
        {notice && <AdminBanner message={notice} tone="success" />}

        <p style={{ fontSize: 12, color: "#888", marginBottom: 14, lineHeight: 1.6 }}>
          Changes apply to the storefront after saving (admin colours are not affected).
        </p>

        {form && preview && (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
                gap: 10,
                marginBottom: 16,
              }}
            >
              {PRESET_CARDS.map((card) => {
                const selected = form.preset === card.id;
                const swatch =
                  card.id === "custom" && isValidHex(form.customHex)
                    ? form.customHex
                    : card.swatch;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setForm((f) => (f ? { ...f, preset: card.id } : f))}
                    style={{
                      textAlign: "left",
                      padding: 12,
                      borderRadius: 10,
                      border: selected ? "2px solid #5B21B6" : "1px solid #E5E5E5",
                      background: selected ? "#F5F3FF" : "#fff",
                      cursor: "pointer",
                    }}
                    data-theme-preset={card.id}
                  >
                    <span
                      style={{
                        display: "block",
                        width: "100%",
                        height: 28,
                        borderRadius: 6,
                        background: swatch,
                        marginBottom: 8,
                      }}
                    />
                    <span style={{ fontSize: 12, fontWeight: 600, color: "#111" }}>{card.label}</span>
                  </button>
                );
              })}
            </div>

            {form.preset === "custom" && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 12,
                  alignItems: "center",
                  marginBottom: 16,
                }}
              >
                <label style={{ fontSize: 13, display: "flex", gap: 8, alignItems: "center" }}>
                  Colour
                  <input
                    type="color"
                    value={isValidHex(form.customHex) ? form.customHex : "#0E7490"}
                    onChange={(e) =>
                      setForm((f) =>
                        f ? { ...f, customHex: e.target.value.toUpperCase() } : f
                      )
                    }
                    aria-label="Custom brand colour picker"
                  />
                </label>
                <label style={{ fontSize: 13, display: "flex", gap: 8, alignItems: "center" }}>
                  Hex
                  <input
                    type="text"
                    value={form.customHex}
                    onChange={(e) =>
                      setForm((f) =>
                        f ? { ...f, customHex: normalizeHexInput(e.target.value) } : f
                      )
                    }
                    maxLength={7}
                    spellCheck={false}
                    style={{
                      width: 110,
                      padding: "8px 10px",
                      border: "1px solid #E5E5E5",
                      borderRadius: 8,
                      fontSize: 13,
                      fontFamily: "monospace",
                    }}
                    aria-label="Custom brand hex"
                  />
                </label>
              </div>
            )}

            {contrast && (
              <p
                style={{
                  fontSize: 13,
                  marginBottom: 14,
                  color: contrast.ok ? "#166534" : "#B91C1C",
                  fontWeight: 600,
                }}
                data-theme-contrast={contrast.ok ? "ok" : "fail"}
              >
                White text on brand: {contrast.ratio.toFixed(1)}:1{" "}
                {contrast.ok ? "✓" : "✗ too low"}
              </p>
            )}

            <div
              data-theme-preview="1"
              style={
                {
                  "--brand": preview.tokens.brand,
                  "--brand-dark": preview.tokens.brandDark,
                  "--brand-50": preview.tokens.brand50,
                  "--brand-100": preview.tokens.brand100,
                  "--brand-rgb": preview.tokens.brandRgb,
                  padding: 16,
                  borderRadius: 12,
                  border: "1px solid #E5E5E5",
                  background: "var(--brand-50)",
                  marginBottom: 16,
                  maxWidth: 480,
                } as React.CSSProperties
              }
            >
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
                <button
                  type="button"
                  style={{
                    background: "var(--brand)",
                    color: "#fff",
                    border: "none",
                    padding: "10px 18px",
                    borderRadius: 8,
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: "default",
                  }}
                >
                  Primary button
                </button>
                <span
                  style={{
                    background: "rgba(var(--brand-rgb), 0.12)",
                    color: "var(--brand)",
                    border: "1px solid rgba(var(--brand-rgb), 0.3)",
                    padding: "4px 10px",
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  Badge
                </span>
                <span style={{ color: "var(--brand)", fontWeight: 700, fontSize: 18 }}>
                  Rs 1,379
                </span>
                <a
                  href="#theme-preview"
                  onClick={(e) => e.preventDefault()}
                  style={{ color: "var(--brand)", fontSize: 13, fontWeight: 600 }}
                >
                  Sample link
                </a>
              </div>
              <div
                style={{
                  marginTop: 12,
                  padding: 12,
                  borderRadius: 8,
                  background: "var(--brand-100)",
                  color: "var(--brand-dark)",
                  fontSize: 12,
                }}
              >
                Light brand background
              </div>
            </div>

            <div
              data-theme-dark-mode="1"
              style={{
                marginTop: 8,
                marginBottom: 16,
                paddingTop: 16,
                borderTop: "1px solid #E5E5E5",
              }}
            >
              <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 8, color: "#111" }}>
                Dark mode
              </h4>
              <p style={{ fontSize: 12, color: "#888", marginBottom: 12, lineHeight: 1.6 }}>
                Auto follows each visitor&apos;s phone/computer setting and shows a light/dark
                switch in the header. Admin, emails and invoices stay light.
              </p>
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 12 }}>
                {(
                  [
                    { id: "off" as const, label: "Off (default)" },
                    { id: "auto" as const, label: "Auto" },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 13,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="radio"
                      name="theme_dark_mode"
                      value={opt.id}
                      checked={form.darkMode === opt.id}
                      onChange={() =>
                        setForm((f) => (f ? { ...f, darkMode: opt.id } : f))
                      }
                      data-theme-dark-mode-option={opt.id}
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
              {darkPreview && (
                <div
                  data-theme-dark-preview="1"
                  style={{
                    maxWidth: 280,
                    padding: 14,
                    borderRadius: 10,
                    background: darkPreview.bg,
                    color: darkPreview.ink,
                    border: `1px solid ${darkPreview.line}`,
                    fontSize: 12,
                  }}
                >
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span
                      style={{
                        display: "inline-block",
                        width: 28,
                        height: 28,
                        borderRadius: 6,
                        background: darkPreview.brand,
                      }}
                    />
                    <span style={{ color: darkPreview.brandInk, fontWeight: 700 }}>
                      Dark preview
                    </span>
                  </div>
                  <p style={{ marginTop: 8, color: darkPreview.muted, marginBottom: 0 }}>
                    Brand fill stays solid; links use brand-ink.
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              className="btn-primary"
              disabled={!canSave || busy}
              onClick={() => {
                void save();
              }}
              style={{
                opacity: !canSave || busy ? 0.5 : 1,
                cursor: !canSave || busy ? "not-allowed" : "pointer",
              }}
            >
              {busy ? "Saving…" : "Save"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
