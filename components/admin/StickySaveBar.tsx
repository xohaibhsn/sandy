"use client";

import { useEffect } from "react";

type Props = {
  dirty: boolean;
  saving?: boolean;
  saveLabel?: string;
  onSave: () => void;
  onCancel: () => void;
  viewHref?: string | null;
  saveDisabled?: boolean;
};

/** Sticky bottom bar with unsaved indicator, Save, Cancel, optional View on site. */
export default function StickySaveBar({
  dirty,
  saving,
  saveLabel = "Save",
  onSave,
  onCancel,
  viewHref,
  saveDisabled,
}: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) {
        e.preventDefault();
        if (!saving && !saveDisabled) onSave();
      }
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSave, onCancel, saving, saveDisabled]);

  useEffect(() => {
    if (!dirty) return;
    const onBefore = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBefore);
    return () => window.removeEventListener("beforeunload", onBefore);
  }, [dirty]);

  return (
    <div
      data-sticky-save-bar="1"
      style={{
        position: "sticky",
        bottom: 0,
        zIndex: 20,
        marginTop: 16,
        marginLeft: -4,
        marginRight: -4,
        padding: "12px 16px",
        background: "#FFFFFF",
        borderTop: "1px solid #E5E5E5",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        flexWrap: "wrap",
        boxShadow: "0 -4px 12px rgba(0,0,0,0.06)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <span
          data-unsaved-indicator={dirty ? "1" : "0"}
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: dirty ? "#9A3412" : "#666666",
            minHeight: 18,
          }}
        >
          {dirty ? "Unsaved changes" : "\u00A0"}
        </span>
        {viewHref ? (
          <a
            href={viewHref}
            target="_blank"
            rel="noopener noreferrer"
            data-view-on-site="1"
            style={{ fontSize: 13, color: "#5B21B6", fontWeight: 600 }}
          >
            View on site
          </a>
        ) : null}
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <button type="button" className="modal-cancel" onClick={onCancel} data-sticky-cancel="1">
          Cancel
        </button>
        <button
          type="button"
          className="modal-save"
          onClick={onSave}
          disabled={!!saving || !!saveDisabled}
          data-sticky-save="1"
        >
          {saving ? "Saving…" : saveLabel}
        </button>
      </div>
    </div>
  );
}
