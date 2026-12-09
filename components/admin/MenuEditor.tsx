"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminRequest } from "@/lib/adminRequest";
import {
  DEFAULT_FOOTER_MENU,
  DEFAULT_HEADER_MENU,
  MENU_FOOTER_KEY,
  MENU_HEADER_KEY,
  defaultMenuFor,
  parseMenuJson,
  validateMenuSetting,
  type MenuItem,
  type MenuScope,
} from "@/lib/menus";
import StickySaveBar from "./StickySaveBar";
import ConfirmDialog from "./ConfirmDialog";
import AdminBanner from "./AdminBanner";

const PAGE_OPTIONS: { label: string; href: string }[] = [
  { label: "Home", href: "/" },
  { label: "Products", href: "/products" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
  { label: "Track Order", href: "/order-tracking" },
  { label: "FAQ", href: "/faq" },
  { label: "Terms & Conditions", href: "/terms" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Refund Policy", href: "/refund-policy" },
  { label: "Shipping Policy", href: "/shipping-policy" },
];

type CatOpt = { name: string; slug: string };
type BlogOpt = { title: string; slug: string };

function cloneItems(items: MenuItem[]): MenuItem[] {
  return items.map((i) => ({ ...i }));
}

function itemsEqual(a: MenuItem[], b: MenuItem[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export default function MenuEditor() {
  const [scope, setScope] = useState<MenuScope>("header");
  const [items, setItems] = useState<MenuItem[]>(() => cloneItems(DEFAULT_HEADER_MENU));
  const [saved, setSaved] = useState<MenuItem[]>(() => cloneItems(DEFAULT_HEADER_MENU));
  const [hasCustom, setHasCustom] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [banner, setBanner] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [customLabel, setCustomLabel] = useState("");
  const [customHref, setCustomHref] = useState("");
  const [customNewTab, setCustomNewTab] = useState(true);
  const [categories, setCategories] = useState<CatOpt[]>([]);
  const [posts, setPosts] = useState<BlogOpt[]>([]);

  const contentKey = scope === "header" ? MENU_HEADER_KEY : MENU_FOOTER_KEY;
  const maxItems = scope === "header" ? 12 : 20;
  const dirty = !itemsEqual(items, saved);

  const applyLoaded = useCallback((content: Record<string, string>, nextScope: MenuScope) => {
    const key = nextScope === "header" ? MENU_HEADER_KEY : MENU_FOOTER_KEY;
    const parsed = parseMenuJson(content[key], nextScope);
    if (parsed) {
      setItems(cloneItems(parsed));
      setSaved(cloneItems(parsed));
      setHasCustom(true);
    } else {
      const defaults = defaultMenuFor(nextScope);
      setItems(cloneItems(defaults));
      setSaved(cloneItems(defaults));
      setHasCustom(false);
    }
  }, []);

  const load = useCallback(async () => {
    setLoadError("");
    const res = await adminRequest<Record<string, string>>("/api/site-content", undefined, {
      expectSuccess: false,
    });
    if (!res.ok || !res.data || typeof res.data !== "object") {
      setLoadError(res.errorMessage || "Could not load menus.");
      return;
    }
    applyLoaded(res.data, scope);
  }, [applyLoaded, scope]);

  useEffect(() => {
    let cancelled = false;
    adminRequest<Record<string, string>>("/api/site-content", undefined, {
      expectSuccess: false,
    }).then((res) => {
      if (cancelled) return;
      if (!res.ok || !res.data || typeof res.data !== "object") {
        setLoadError(res.errorMessage || "Could not load menus.");
        return;
      }
      applyLoaded(res.data, scope);
    });
    fetch("/api/public-categories")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (cancelled || !Array.isArray(data)) return;
        setCategories(
          data
            .filter((c: { name?: string; slug?: string; active?: number }) => c?.name && c?.slug)
            .map((c: { name: string; slug: string }) => ({ name: c.name, slug: c.slug }))
        );
      })
      .catch(() => {
        if (!cancelled) setCategories([]);
      });
    fetch("/api/blog")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data) ? data : Array.isArray(data?.posts) ? data.posts : [];
        setPosts(
          list
            .filter(
              (p: { title?: string; slug?: string; status?: string }) =>
                p?.title && p?.slug && (p.status == null || p.status === "published")
            )
            .map((p: { title: string; slug: string }) => ({ title: p.title, slug: p.slug }))
        );
      })
      .catch(() => {
        if (!cancelled) setPosts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [applyLoaded, scope]);

  const switchScope = (next: MenuScope) => {
    if (dirty) {
      setBanner("Save or cancel unsaved changes before switching Header / Footer.");
      return;
    }
    setScope(next);
    setPickerOpen(false);
    setBanner("");
    setNotice("");
  };

  const move = (index: number, dir: -1 | 1) => {
    setItems((prev) => {
      const next = cloneItems(prev);
      const j = index + dir;
      if (j < 0 || j >= next.length) return prev;
      const tmp = next[index];
      next[index] = next[j];
      next[j] = tmp;
      return next;
    });
  };

  const removeAt = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const renameAt = (index: number, label: string) => {
    setItems((prev) => {
      const next = cloneItems(prev);
      next[index] = { ...next[index], label };
      return next;
    });
  };

  const addItem = (item: MenuItem) => {
    if (items.length >= maxItems) {
      setBanner(`${scope === "header" ? "Header" : "Footer"} menu may have at most ${maxItems} items.`);
      return;
    }
    if (item.kind === "categories" && items.some((i) => i.kind === "categories")) {
      setBanner("Header may include at most one Categories dropdown.");
      return;
    }
    setItems((prev) => [...prev, item]);
    setPickerOpen(false);
    setBanner("");
  };

  const preview = useMemo(() => items, [items]);

  const onSave = async () => {
    setBusy(true);
    setBanner("");
    setNotice("");
    const check = validateMenuSetting(contentKey, items);
    if (!check.ok) {
      setBusy(false);
      setBanner(check.error);
      return;
    }
    const res = await adminRequest("/api/site-content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: contentKey, value: check.value }),
    });
    setBusy(false);
    if (!res.ok) {
      setBanner(res.errorMessage || "Could not save menu.");
      return;
    }
    setSaved(cloneItems(items));
    setHasCustom(true);
    setNotice("Menu saved.");
  };

  const onCancel = () => {
    setItems(cloneItems(saved));
    setBanner("");
    setNotice("");
  };

  const onResetConfirm = async () => {
    setResetOpen(false);
    setBusy(true);
    setBanner("");
    const res = await adminRequest("/api/site-content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: contentKey, value: "" }),
    });
    setBusy(false);
    if (!res.ok) {
      setBanner(res.errorMessage || "Could not reset menu.");
      return;
    }
    const defaults = defaultMenuFor(scope);
    setItems(cloneItems(defaults));
    setSaved(cloneItems(defaults));
    setHasCustom(false);
    setNotice("Reset to default (custom menu cleared).");
  };

  return (
    <div data-menu-editor="1" style={{ color: "#111111", maxWidth: 920 }}>
      <p style={{ fontSize: 13, color: "#444444", marginTop: 0, lineHeight: 1.5 }}>
        Edit storefront header and footer link lists. Changing menus changes internal links — tell the SEO
        Supervisor.{" "}
        <span data-menu-custom={hasCustom ? "1" : "0"} style={{ color: "#555555" }}>
          {hasCustom ? "Custom menu saved." : "Showing defaults (no custom menu saved)."}
        </span>
      </p>

      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <button
          type="button"
          data-menu-scope="header"
          onClick={() => switchScope("header")}
          style={{
            padding: "8px 14px",
            borderRadius: 8,
            border: scope === "header" ? "1px solid #5B21B6" : "1px solid #DDDDDD",
            background: scope === "header" ? "rgba(91,33,182,0.08)" : "#FFFFFF",
            color: "#111111",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Header
        </button>
        <button
          type="button"
          data-menu-scope="footer"
          onClick={() => switchScope("footer")}
          style={{
            padding: "8px 14px",
            borderRadius: 8,
            border: scope === "footer" ? "1px solid #5B21B6" : "1px solid #DDDDDD",
            background: scope === "footer" ? "rgba(91,33,182,0.08)" : "#FFFFFF",
            color: "#111111",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Footer
        </button>
        <button
          type="button"
          data-menu-reset="1"
          onClick={() => setResetOpen(true)}
          style={{
            marginLeft: "auto",
            padding: "8px 14px",
            borderRadius: 8,
            border: "1px solid #DDDDDD",
            background: "#FFFFFF",
            color: "#9A3412",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Reset to default
        </button>
      </div>

      {loadError ? <AdminBanner message={loadError} tone="error" onRetry={() => void load()} /> : null}
      {banner ? (
        <div
          role="alert"
          style={{
            marginBottom: 12,
            padding: "10px 14px",
            background: "rgba(220,38,38,0.08)",
            borderRadius: 8,
            color: "#991B1B",
            fontSize: 13,
          }}
        >
          {banner}
        </div>
      ) : null}
      {notice ? (
        <div
          style={{
            marginBottom: 12,
            padding: "10px 14px",
            background: "rgba(22,163,74,0.1)",
            borderRadius: 8,
            color: "#166534",
            fontSize: 13,
          }}
        >
          {notice}
        </div>
      ) : null}

      <div
        data-menu-preview="1"
        style={{
          marginBottom: 16,
          padding: "12px 14px",
          background: "#FAFAFA",
          border: "1px solid #E5E5E5",
          borderRadius: 8,
          color: "#111111",
        }}
      >
        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8, color: "#333333" }}>Live preview</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 13 }}>
          {preview.map((item, i) => (
            <span key={`pv-${i}`} style={{ color: "#5B21B6" }}>
              {item.kind === "categories" ? `${item.label} ▾` : item.label}
              {i < preview.length - 1 ? " ·" : ""}
            </span>
          ))}
          {preview.length === 0 ? <span style={{ color: "#666666" }}>(empty)</span> : null}
        </div>
      </div>

      <ul
        data-menu-list="1"
        style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}
      >
        {items.map((item, index) => (
          <li
            key={`row-${index}`}
            data-menu-row={index}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 12px",
              border: "1px solid #E5E5E5",
              borderRadius: 8,
              background: "#FFFFFF",
              flexWrap: "wrap",
            }}
          >
            <input
              aria-label={`Label for item ${index + 1}`}
              value={item.label}
              onChange={(e) => renameAt(index, e.target.value)}
              maxLength={40}
              style={{
                flex: "1 1 160px",
                minWidth: 120,
                padding: "8px 10px",
                border: "1px solid #CCCCCC",
                borderRadius: 6,
                color: "#111111",
                background: "#FFFFFF",
              }}
            />
            <span style={{ fontSize: 12, color: "#555555", flex: "1 1 140px" }}>
              {item.kind === "categories" ? "Categories dropdown" : item.href}
              {item.newTab ? " ↗" : ""}
            </span>
            <button
              type="button"
              aria-label={`Move item ${index + 1} up`}
              data-menu-up={index}
              disabled={index === 0}
              onClick={() => move(index, -1)}
              style={{ padding: "6px 10px", cursor: index === 0 ? "not-allowed" : "pointer" }}
            >
              Up
            </button>
            <button
              type="button"
              aria-label={`Move item ${index + 1} down`}
              data-menu-down={index}
              disabled={index === items.length - 1}
              onClick={() => move(index, 1)}
              style={{ padding: "6px 10px", cursor: index === items.length - 1 ? "not-allowed" : "pointer" }}
            >
              Down
            </button>
            <button
              type="button"
              aria-label={`Remove item ${index + 1}`}
              data-menu-remove={index}
              onClick={() => removeAt(index)}
              style={{ padding: "6px 10px", color: "#991B1B", cursor: "pointer" }}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>

      <div style={{ marginTop: 14 }}>
        <button
          type="button"
          data-menu-add="1"
          onClick={() => setPickerOpen((v) => !v)}
          style={{
            padding: "8px 14px",
            borderRadius: 8,
            border: "1px solid #5B21B6",
            background: "#FFFFFF",
            color: "#5B21B6",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {pickerOpen ? "Close add item" : "Add item"}
        </button>
      </div>

      {pickerOpen ? (
        <div
          data-menu-picker="1"
          style={{
            marginTop: 12,
            padding: 14,
            border: "1px solid #E5E5E5",
            borderRadius: 8,
            background: "#FFFFFF",
            color: "#111111",
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13 }}>Pages</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
            {PAGE_OPTIONS.map((p) => (
              <button
                key={p.href}
                type="button"
                onClick={() =>
                  addItem({ label: p.label, href: p.href, newTab: false, kind: "link" })
                }
                style={{ padding: "6px 10px", cursor: "pointer", color: "#111111" }}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13 }}>Categories</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
            {categories.length === 0 ? (
              <span style={{ fontSize: 12, color: "#666666" }}>No categories</span>
            ) : (
              categories.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() =>
                    addItem({
                      label: c.name.slice(0, 40),
                      href: `/category/${c.slug}`,
                      newTab: false,
                      kind: "link",
                    })
                  }
                  style={{ padding: "6px 10px", cursor: "pointer", color: "#111111" }}
                >
                  {c.name}
                </button>
              ))
            )}
          </div>

          <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13 }}>Published blog posts</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
            {posts.length === 0 ? (
              <span style={{ fontSize: 12, color: "#666666" }}>No published posts</span>
            ) : (
              posts.slice(0, 30).map((p) => (
                <button
                  key={p.slug}
                  type="button"
                  onClick={() =>
                    addItem({
                      label: p.title.slice(0, 40),
                      href: `/blog/${p.slug}`,
                      newTab: false,
                      kind: "link",
                    })
                  }
                  style={{ padding: "6px 10px", cursor: "pointer", color: "#111111" }}
                >
                  {p.title.slice(0, 40)}
                </button>
              ))
            )}
          </div>

          {scope === "header" ? (
            <div style={{ marginBottom: 14 }}>
              <button
                type="button"
                data-menu-add-categories="1"
                onClick={() =>
                  addItem({ label: "Categories", href: "", newTab: false, kind: "categories" })
                }
                style={{ padding: "6px 10px", cursor: "pointer", color: "#111111" }}
              >
                Categories dropdown
              </button>
            </div>
          ) : null}

          <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 13 }}>Custom link (https only)</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <input
              placeholder="Label"
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              maxLength={40}
              style={{ padding: "8px 10px", border: "1px solid #CCCCCC", borderRadius: 6, color: "#111111" }}
            />
            <input
              placeholder="https://…"
              value={customHref}
              onChange={(e) => setCustomHref(e.target.value)}
              style={{
                padding: "8px 10px",
                border: "1px solid #CCCCCC",
                borderRadius: 6,
                minWidth: 220,
                color: "#111111",
              }}
            />
            <label style={{ fontSize: 13, color: "#333333", display: "flex", gap: 6, alignItems: "center" }}>
              <input
                type="checkbox"
                checked={customNewTab}
                onChange={(e) => setCustomNewTab(e.target.checked)}
              />
              Open in new tab
            </label>
            <button
              type="button"
              onClick={() => {
                addItem({
                  label: customLabel.trim() || "Link",
                  href: customHref.trim(),
                  newTab: customNewTab,
                  kind: "link",
                });
                setCustomLabel("");
                setCustomHref("");
              }}
              style={{ padding: "6px 10px", cursor: "pointer", color: "#111111" }}
            >
              Add custom link
            </button>
          </div>
        </div>
      ) : null}

      <StickySaveBar
        dirty={dirty}
        saving={busy}
        onSave={() => void onSave()}
        onCancel={onCancel}
        viewHref="/"
        saveDisabled={busy || items.length === 0}
      />

      <ConfirmDialog
        open={resetOpen}
        title="Reset to default?"
        message="This clears the saved custom menu so the storefront uses today's built-in links again."
        confirmLabel="Reset"
        tone="danger"
        onConfirm={() => void onResetConfirm()}
        onCancel={() => setResetOpen(false)}
      />

      {/* Keep defaults referenced so tree-shaking does not drop them in tests. */}
      <span hidden data-defaults={`${DEFAULT_HEADER_MENU.length}:${DEFAULT_FOOTER_MENU.length}`} />
    </div>
  );
}
