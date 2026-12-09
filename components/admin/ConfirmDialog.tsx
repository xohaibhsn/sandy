"use client";

type Props = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  onConfirm: () => void;
  onCancel: () => void;
};

/** App-owned confirm modal (no window.confirm). */
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "default",
  onConfirm,
  onCancel,
}: Props) {
  if (!open) return null;
  const confirmBg = tone === "danger" ? "#DC2626" : "#5B21B6";
  return (
    <div
      className="modal-overlay"
      data-confirm-dialog="1"
      style={{ zIndex: 5000 }}
      onClick={onCancel}
      role="presentation"
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        style={{ maxWidth: 420, width: "92vw", background: "#FFFFFF", color: "#111111" }}
      >
        <div id="confirm-dialog-title" className="modal-title" style={{ color: "#111111" }}>
          {title}
        </div>
        <p style={{ margin: "0 0 20px", fontSize: 14, lineHeight: 1.5, color: "#333333" }}>{message}</p>
        <div className="modal-actions" style={{ marginTop: 8 }}>
          <button type="button" className="modal-cancel" onClick={onCancel} data-confirm-cancel="1">
            {cancelLabel}
          </button>
          <button
            type="button"
            className="modal-save"
            style={{ background: confirmBg, borderColor: confirmBg }}
            onClick={onConfirm}
            data-confirm-ok="1"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
