/**
 * Media library (CMS-SEO-P5 / migration 0014).
 * Schema-safe: when media_assets is missing, probes return false and callers skip inserts
 * with no error. Negative probe re-check every 30s (same pattern as productTypes / shippingSchema).
 */
import crypto from "crypto";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import type { AdminSession } from "./adminAuth";

export const MEDIA_LIBRARY_NOTE =
  "Run migration 0014 to enable the media library";

/** Public upload folders that may be recorded. Never sandy/receipts. */
export const MEDIA_RECORD_FOLDERS = [
  "sandy/products",
  "sandy/logo",
  "sandy/hero-slides",
  "sandy/whatsapp-icon",
  "sandy/og",
] as const;

export type MediaRecordFolder = (typeof MEDIA_RECORD_FOLDERS)[number];

export const SITE_CONTENT_IMAGE_KEYS = [
  "site_logo_url",
  "favicon_url",
  "og_default_image",
  "whatsapp_icon_url",
  "hero_slide_1",
  "hero_slide_2",
  "hero_slide_3",
  "hero_slide_4",
] as const;

const PAGE_SIZE = 24;
const NEGATIVE_RECHECK_MS = 30_000;

type Queryable = {
  query: <T = RowDataPacket[]>(
    sql: string,
    params?: unknown[]
  ) => Promise<[T, unknown]>;
};

type ProbeState = { present: boolean | null; lastNegativeAt: number };

const mediaTableState: ProbeState = { present: null, lastNegativeAt: 0 };

/** Test-only: clear media_assets schema probe. */
export function resetMediaAssetsSchemaCache(): void {
  mediaTableState.present = null;
  mediaTableState.lastNegativeAt = 0;
}

async function cachedProbe(
  state: ProbeState,
  run: () => Promise<boolean>
): Promise<boolean> {
  if (state.present === true) return true;
  const now = Date.now();
  if (state.present === false && now - state.lastNegativeAt < NEGATIVE_RECHECK_MS) {
    return false;
  }
  try {
    const found = await run();
    if (found) {
      state.present = true;
      return true;
    }
    state.present = false;
    state.lastNegativeAt = now;
    return false;
  } catch {
    state.present = false;
    state.lastNegativeAt = now;
    return false;
  }
}

async function tableExists(db: Queryable, table: string): Promise<boolean> {
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? LIMIT 1`,
    [table]
  );
  return Array.isArray(rows) && rows.length > 0;
}

export function hasMediaAssetsTable(db: Queryable): Promise<boolean> {
  return cachedProbe(mediaTableState, () => tableExists(db, "media_assets"));
}

export function mediaUrlHash(url: string): string {
  return crypto.createHash("sha256").update(String(url), "utf8").digest("hex");
}

export function isRecordableFolder(folder: string): folder is MediaRecordFolder {
  return (MEDIA_RECORD_FOLDERS as readonly string[]).includes(folder);
}

/** Strip control chars and HTML; trim; max 255. Returns null when invalid. */
export function sanitizeMediaText(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (/[<>]/.test(s) || /<\/?[a-z]/i.test(s)) return null;
  if (s.length > 255) return null;
  return s;
}

export type MediaAssetRow = {
  id: number;
  url: string;
  folder: string;
  mime: string | null;
  width: number | null;
  height: number | null;
  bytes: number | null;
  alt_text: string;
  title: string;
  created_at: string | Date;
  created_by?: string | null;
  public_id?: string | null;
  source?: string;
};

export type RecordUploadInput = {
  url: string;
  folder: string;
  publicId?: string | null;
  mime?: string | null;
  width?: number | null;
  height?: number | null;
  bytes?: number | null;
  createdBy?: string | null;
};

/**
 * Best-effort insert after a successful public upload.
 * No-op when table missing, folder not recordable, or url empty.
 * Never throws to the caller.
 */
export async function recordMediaAssetOnUpload(
  db: Queryable,
  input: RecordUploadInput
): Promise<void> {
  try {
    if (!input.url || !isRecordableFolder(input.folder)) return;
    if (!(await hasMediaAssetsTable(db))) return;
    const url = String(input.url).slice(0, 1024);
    const hash = mediaUrlHash(url);
    await db.query(
      `INSERT INTO media_assets
        (url, url_hash, public_id, folder, mime, width, height, bytes, alt_text, title, source, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', '', 'upload', ?)
       ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP`,
      [
        url,
        hash,
        input.publicId ? String(input.publicId).slice(0, 255) : null,
        input.folder,
        input.mime ? String(input.mime).slice(0, 64) : null,
        Number.isFinite(Number(input.width)) ? Math.floor(Number(input.width)) : null,
        Number.isFinite(Number(input.height)) ? Math.floor(Number(input.height)) : null,
        Number.isFinite(Number(input.bytes)) ? Math.floor(Number(input.bytes)) : null,
        input.createdBy ? String(input.createdBy).slice(0, 64) : null,
      ]
    );
  } catch (err) {
    const code = (err as { code?: unknown } | null)?.code || "unknown";
    console.error("[mediaAssets] record on upload failed", code);
  }
}

export type ListMediaOpts = {
  page?: number;
  q?: string;
  folder?: string;
  missingAlt?: boolean;
  includeCreatedBy?: boolean;
};

export async function listMediaAssets(
  db: Queryable,
  opts: ListMediaOpts = {}
): Promise<{ enabled: boolean; items: MediaAssetRow[]; total: number; page: number; pageSize: number; missingAltCount: number }> {
  const pageSize = PAGE_SIZE;
  const page = Math.max(1, Math.floor(Number(opts.page) || 1));
  if (!(await hasMediaAssetsTable(db))) {
    return { enabled: false, items: [], total: 0, page, pageSize, missingAltCount: 0 };
  }

  const where: string[] = [`folder <> 'sandy/receipts'`];
  const params: unknown[] = [];

  if (opts.folder && isRecordableFolder(opts.folder)) {
    where.push("folder = ?");
    params.push(opts.folder);
  }
  if (opts.q && opts.q.trim()) {
    const like = `%${opts.q.trim().replace(/[%_\\]/g, "").slice(0, 80)}%`;
    where.push("(title LIKE ? OR alt_text LIKE ? OR folder LIKE ?)");
    params.push(like, like, like);
  }
  if (opts.missingAlt) {
    where.push("(alt_text IS NULL OR TRIM(alt_text) = '')");
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const [countRows] = await db.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS c FROM media_assets ${whereSql}`,
    params
  );
  const total = Number((countRows as RowDataPacket[])[0]?.c || 0);

  const [missRows] = await db.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS c FROM media_assets
     WHERE folder <> 'sandy/receipts' AND (alt_text IS NULL OR TRIM(alt_text) = '')`
  );
  const missingAltCount = Number((missRows as RowDataPacket[])[0]?.c || 0);

  const offset = (page - 1) * pageSize;
  const cols = opts.includeCreatedBy
    ? "id, url, folder, mime, width, height, bytes, alt_text, title, created_at, created_by, public_id, source"
    : "id, url, folder, mime, width, height, bytes, alt_text, title, created_at, public_id, source";
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT ${cols} FROM media_assets ${whereSql}
     ORDER BY created_at DESC, id DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  const items = (Array.isArray(rows) ? rows : []).map((r) => ({
    id: Number(r.id),
    url: String(r.url || ""),
    folder: String(r.folder || ""),
    mime: r.mime == null ? null : String(r.mime),
    width: r.width == null ? null : Number(r.width),
    height: r.height == null ? null : Number(r.height),
    bytes: r.bytes == null ? null : Number(r.bytes),
    alt_text: String(r.alt_text || ""),
    title: String(r.title || ""),
    created_at: r.created_at,
    ...(opts.includeCreatedBy ? { created_by: r.created_by == null ? null : String(r.created_by) } : {}),
    public_id: r.public_id == null ? null : String(r.public_id),
    source: r.source == null ? undefined : String(r.source),
  }));

  return { enabled: true, items, total, page, pageSize, missingAltCount };
}

export type MediaUsageRef = { type: string; id: number | string; name: string };

export async function findMediaUsage(
  db: Queryable,
  assetId: number
): Promise<{ enabled: boolean; url: string | null; usage: MediaUsageRef[] }> {
  if (!(await hasMediaAssetsTable(db))) {
    return { enabled: false, url: null, usage: [] };
  }
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT id, url FROM media_assets WHERE id = ? AND folder <> 'sandy/receipts' LIMIT 1`,
    [assetId]
  );
  if (!Array.isArray(rows) || !rows[0]) {
    return { enabled: true, url: null, usage: [] };
  }
  const url = String(rows[0].url || "");
  const usage: MediaUsageRef[] = [];

  const [products] = await db.query<RowDataPacket[]>(
    `SELECT id, name FROM products WHERE image = ? LIMIT 100`,
    [url]
  );
  for (const p of Array.isArray(products) ? products : []) {
    usage.push({ type: "product", id: Number(p.id), name: String(p.name || "") });
  }

  const [cats] = await db.query<RowDataPacket[]>(
    `SELECT id, name FROM categories WHERE image = ? LIMIT 100`,
    [url]
  );
  for (const c of Array.isArray(cats) ? cats : []) {
    usage.push({ type: "category", id: Number(c.id), name: String(c.name || "") });
  }

  const [blogsFeat] = await db.query<RowDataPacket[]>(
    `SELECT id, title FROM blog_posts WHERE featured_image = ? LIMIT 100`,
    [url]
  );
  for (const b of Array.isArray(blogsFeat) ? blogsFeat : []) {
    usage.push({ type: "blog", id: Number(b.id), name: String(b.title || "") });
  }

  const [blogsContent] = await db.query<RowDataPacket[]>(
    `SELECT id, title FROM blog_posts WHERE content LIKE ? LIMIT 100`,
    [`%${url}%`]
  );
  const seenBlog = new Set(usage.filter((u) => u.type === "blog").map((u) => u.id));
  for (const b of Array.isArray(blogsContent) ? blogsContent : []) {
    const id = Number(b.id);
    if (seenBlog.has(id)) continue;
    usage.push({ type: "blog_content", id, name: String(b.title || "") });
  }

  const placeholders = SITE_CONTENT_IMAGE_KEYS.map(() => "?").join(",");
  const [settings] = await db.query<RowDataPacket[]>(
    `SELECT content_key, content_value FROM site_content
     WHERE content_key IN (${placeholders}) AND content_value = ? LIMIT 50`,
    [...SITE_CONTENT_IMAGE_KEYS, url]
  );
  for (const s of Array.isArray(settings) ? settings : []) {
    usage.push({
      type: "site_content",
      id: String(s.content_key || ""),
      name: String(s.content_key || ""),
    });
  }

  return { enabled: true, url, usage };
}

export async function updateMediaAssetText(
  db: Queryable,
  id: number,
  altText: string,
  title: string
): Promise<"ok" | "missing_table" | "not_found"> {
  if (!(await hasMediaAssetsTable(db))) return "missing_table";
  const [result] = await db.query<ResultSetHeader>(
    `UPDATE media_assets SET alt_text = ?, title = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND folder <> 'sandy/receipts'`,
    [altText, title, id]
  );
  const affected = Number((result as ResultSetHeader)?.affectedRows || 0);
  return affected > 0 ? "ok" : "not_found";
}

const HTTP_IMG_RE = /https?:\/\/[^\s"'<>\\]+/gi;

function extractHttpUrls(text: string): string[] {
  const out: string[] = [];
  const m = String(text || "").match(HTTP_IMG_RE);
  if (!m) return out;
  for (const u of m) {
    const clean = u.replace(/[),.;]+$/, "");
    if (/\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(clean) || /res\.cloudinary\.com/i.test(clean)) {
      out.push(clean.slice(0, 1024));
    }
  }
  return out;
}

function guessFolder(url: string): MediaRecordFolder {
  const u = url.toLowerCase();
  if (u.includes("/sandy/logo") || u.includes("/logo/")) return "sandy/logo";
  if (u.includes("/sandy/hero") || u.includes("hero-slide")) return "sandy/hero-slides";
  if (u.includes("whatsapp")) return "sandy/whatsapp-icon";
  if (u.includes("/sandy/og") || u.includes("og_default") || u.includes("/og/")) return "sandy/og";
  return "sandy/products";
}

/**
 * Import http(s) image URLs already stored in products/categories/blog/site_content.
 * Dedupes by url_hash. Never imports receipts. Returns counts only.
 */
export async function importExistingMedia(
  db: Queryable
): Promise<{ enabled: boolean; scanned: number; inserted: number; skipped: number }> {
  if (!(await hasMediaAssetsTable(db))) {
    return { enabled: false, scanned: 0, inserted: 0, skipped: 0 };
  }

  const urls = new Map<string, MediaRecordFolder>();

  const add = (raw: unknown, folderHint?: MediaRecordFolder) => {
    const s = String(raw || "").trim();
    if (!/^https?:\/\//i.test(s)) return;
    if (/sandy\/receipts/i.test(s)) return;
    const url = s.slice(0, 1024);
    if (!urls.has(url)) urls.set(url, folderHint || guessFolder(url));
  };

  const [products] = await db.query<RowDataPacket[]>(
    `SELECT image FROM products WHERE image IS NOT NULL AND image <> '' LIMIT 5000`
  );
  for (const r of Array.isArray(products) ? products : []) add(r.image, "sandy/products");

  const [cats] = await db.query<RowDataPacket[]>(
    `SELECT image FROM categories WHERE image IS NOT NULL AND image <> '' LIMIT 2000`
  );
  for (const r of Array.isArray(cats) ? cats : []) add(r.image, "sandy/products");

  const [blogs] = await db.query<RowDataPacket[]>(
    `SELECT featured_image, content FROM blog_posts LIMIT 2000`
  );
  for (const r of Array.isArray(blogs) ? blogs : []) {
    add(r.featured_image, "sandy/products");
    for (const u of extractHttpUrls(String(r.content || ""))) add(u, "sandy/products");
  }

  const placeholders = SITE_CONTENT_IMAGE_KEYS.map(() => "?").join(",");
  const [settings] = await db.query<RowDataPacket[]>(
    `SELECT content_key, content_value FROM site_content WHERE content_key IN (${placeholders})`,
    [...SITE_CONTENT_IMAGE_KEYS]
  );
  for (const r of Array.isArray(settings) ? settings : []) {
    const key = String(r.content_key || "");
    let folder: MediaRecordFolder = "sandy/products";
    if (key === "site_logo_url") folder = "sandy/logo";
    else if (key === "whatsapp_icon_url") folder = "sandy/whatsapp-icon";
    else if (key === "og_default_image") folder = "sandy/og";
    else if (key.startsWith("hero_slide_")) folder = "sandy/hero-slides";
    else if (key === "favicon_url") folder = "sandy/logo";
    add(r.content_value, folder);
  }

  let inserted = 0;
  let skipped = 0;
  for (const [url, folder] of urls) {
    const hash = mediaUrlHash(url);
    try {
      const [result] = await db.query<ResultSetHeader>(
        `INSERT IGNORE INTO media_assets
          (url, url_hash, public_id, folder, mime, width, height, bytes, alt_text, title, source, created_by)
         VALUES (?, ?, NULL, ?, NULL, NULL, NULL, NULL, '', '', 'import', NULL)`,
        [url, hash, folder]
      );
      const aff = Number((result as ResultSetHeader)?.affectedRows || 0);
      if (aff > 0) inserted += 1;
      else skipped += 1;
    } catch {
      skipped += 1;
    }
  }

  return { enabled: true, scanned: urls.size, inserted, skipped };
}

export function createdByFromSession(session: AdminSession): string {
  if (session.staffId != null) return String(session.staffId);
  return String(session.name || "admin").slice(0, 64);
}

export { PAGE_SIZE as MEDIA_PAGE_SIZE };
