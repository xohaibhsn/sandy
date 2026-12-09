/** Browser-local blog draft autosave helpers (injected storage; quota-safe). */

export const BLOG_DRAFT_PREFIX = "sy-blog-draft:";
export const BLOG_DRAFT_MAX_BYTES = 200 * 1024;

export type BlogDraftEnvelope = {
  savedAt: number; // epoch ms
  form: Record<string, unknown>;
};

export function blogDraftKey(postId: number | "new"): string {
  return `${BLOG_DRAFT_PREFIX}${postId === "new" ? "new" : String(postId)}`;
}

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function readBlogDraft(
  storage: StorageLike,
  postId: number | "new"
): BlogDraftEnvelope | null {
  try {
    const raw = storage.getItem(blogDraftKey(postId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BlogDraftEnvelope;
    if (!parsed || typeof parsed.savedAt !== "number" || !parsed.form) return null;
    return parsed;
  } catch {
    return null;
  }
}

export type WriteDraftResult =
  | { ok: true; bytes: number }
  | { ok: false; reason: "quota" | "disabled" | "too_large" | "error"; error?: string };

export function writeBlogDraft(
  storage: StorageLike,
  postId: number | "new",
  form: Record<string, unknown>,
  nowMs: number = Date.now()
): WriteDraftResult {
  const envelope: BlogDraftEnvelope = { savedAt: nowMs, form };
  let serialized: string;
  try {
    serialized = JSON.stringify(envelope);
  } catch (e) {
    return { ok: false, reason: "error", error: e instanceof Error ? e.message : String(e) };
  }
  const bytes = new TextEncoder().encode(serialized).length;
  if (bytes > BLOG_DRAFT_MAX_BYTES) {
    return { ok: false, reason: "too_large" };
  }
  try {
    storage.setItem(blogDraftKey(postId), serialized);
    return { ok: true, bytes };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const quota =
      (typeof DOMException !== "undefined" && e instanceof DOMException && e.name === "QuotaExceededError") ||
      /quota/i.test(msg);
    return { ok: false, reason: quota ? "quota" : "disabled", error: msg };
  }
}

export function clearBlogDraft(storage: StorageLike, postId: number | "new"): void {
  try {
    storage.removeItem(blogDraftKey(postId));
  } catch {
    // ignore
  }
}

/** True when local draft is newer than the opened server baseline timestamp (ms). */
export function isDraftNewer(
  draft: BlogDraftEnvelope | null,
  openedAtMs: number
): boolean {
  if (!draft) return false;
  return draft.savedAt > openedAtMs;
}

export function formatDraftTime(savedAt: number): string {
  try {
    return new Date(savedAt).toLocaleString();
  } catch {
    return String(savedAt);
  }
}
