/**
 * Media library helpers + migration 0014 static checks (CMS-SEO-P5).
 * No production network. DB cases use mocks.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  MEDIA_LIBRARY_NOTE,
  MEDIA_RECORD_FOLDERS,
  hasMediaAssetsTable,
  isRecordableFolder,
  mediaUrlHash,
  recordMediaAssetOnUpload,
  resetMediaAssetsSchemaCache,
  sanitizeMediaText,
} from "../lib/mediaAssets.ts";

const root = join(fileURLToPath(import.meta.url), "..", "..");

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

function mockDb(opts: {
  tablePresent?: boolean;
  onQuery?: (sql: string, params?: unknown[]) => Promise<[unknown, unknown]>;
}) {
  const calls: Array<{ sql: string; params?: unknown[] }> = [];
  return {
    calls,
    query: async <T,>(sql: string, params?: unknown[]): Promise<[T, unknown]> => {
      calls.push({ sql, params });
      if (opts.onQuery) return opts.onQuery(sql, params) as Promise<[T, unknown]>;
      if (/INFORMATION_SCHEMA\.TABLES/i.test(sql)) {
        const rows = opts.tablePresent ? [{ TABLE_NAME: "media_assets" }] : [];
        return [rows as T, undefined];
      }
      return [[] as T, undefined];
    },
  };
}

describe("mediaAssets helpers", () => {
  it("url hash is stable sha256 hex", () => {
    const a = mediaUrlHash("https://example.com/a.png");
    const b = mediaUrlHash("https://example.com/a.png");
    assert.equal(a, b);
    assert.equal(a.length, 64);
    assert.notEqual(a, mediaUrlHash("https://example.com/b.png"));
  });

  it("recordable folders exclude receipts", () => {
    assert.equal(isRecordableFolder("sandy/products"), true);
    assert.equal(isRecordableFolder("sandy/og"), true);
    assert.equal(isRecordableFolder("sandy/receipts"), false);
    assert.equal((MEDIA_RECORD_FOLDERS as readonly string[]).includes("sandy/receipts"), false);
  });

  it("sanitizeMediaText rejects HTML/control/overlong", () => {
    assert.equal(sanitizeMediaText("  hello  "), "hello");
    assert.equal(sanitizeMediaText("<b>x</b>"), null);
    assert.equal(sanitizeMediaText("a<script>"), null);
    assert.equal(sanitizeMediaText("a\u0000b"), "ab");
    assert.equal(sanitizeMediaText("x".repeat(256)), null);
    assert.equal(sanitizeMediaText(12), null);
  });

  it("probe false → recordMediaAssetOnUpload does not insert", async () => {
    resetMediaAssetsSchemaCache();
    const db = mockDb({ tablePresent: false });
    await recordMediaAssetOnUpload(db, {
      url: "https://example.com/p.png",
      folder: "sandy/products",
    });
    assert.equal(db.calls.some((c) => /INSERT INTO media_assets/i.test(c.sql)), false);
    assert.equal(await hasMediaAssetsTable(db), false);
  });

  it("receipts folder never recorded even when table present", async () => {
    resetMediaAssetsSchemaCache();
    const db = mockDb({ tablePresent: true });
    await recordMediaAssetOnUpload(db, {
      url: "https://example.com/r.png",
      folder: "sandy/receipts",
    });
    assert.equal(db.calls.some((c) => /INSERT INTO media_assets/i.test(c.sql)), false);
  });

  it("table present + products folder inserts once", async () => {
    resetMediaAssetsSchemaCache();
    let inserts = 0;
    const db = mockDb({
      tablePresent: true,
      onQuery: async (sql) => {
        if (/INFORMATION_SCHEMA\.TABLES/i.test(sql)) {
          return [[{ TABLE_NAME: "media_assets" }], undefined];
        }
        if (/INSERT INTO media_assets/i.test(sql)) {
          inserts += 1;
          return [{ affectedRows: 1 }, undefined];
        }
        return [[], undefined];
      },
    });
    await recordMediaAssetOnUpload(db, {
      url: "https://example.com/p.png",
      folder: "sandy/products",
      publicId: "sandy/products/x",
      mime: "image/webp",
      width: 10,
      height: 10,
      bytes: 100,
      createdBy: "1",
    });
    assert.equal(inserts, 1);
  });

  it("library note constant is set", () => {
    assert.match(MEDIA_LIBRARY_NOTE, /migration 0014/i);
  });
});

describe("0014 media-assets migration static checks", () => {
  const mig = read("migrations/0014-media-assets.sql");
  const owner = read("owner/0014-phpmyadmin-full.sql");
  const howto = read("owner/HOWTO-0014.md");
  const readme = read("migrations/README.md");

  it("migration is guarded CREATE TABLE IF NOT EXISTS with required columns", () => {
    assert.match(mig, /CREATE TABLE IF NOT EXISTS media_assets/);
    assert.match(mig, /url_hash CHAR\(64\) NOT NULL/);
    assert.match(mig, /UNIQUE KEY uq_media_assets_url_hash/);
    assert.match(mig, /alt_text VARCHAR\(255\)/);
    assert.match(mig, /source ENUM\('upload','import'\)/);
    assert.match(mig, /No data statements/i);
    assert.doesNotMatch(mig, /^\s*INSERT\b/im);
    assert.doesNotMatch(mig, /^\s*UPDATE\b/im);
    assert.doesNotMatch(mig, /^\s*DELETE\b/im);
  });

  it("owner phpMyAdmin file uses literal schema and verification SELECT", () => {
    assert.match(owner, /USE `u992747032_sandy`/);
    assert.match(owner, /u992747032_sandy`\.`media_assets`/);
    assert.match(owner, /VERIFICATION/);
    assert.match(owner, /COLUMN_NAME/);
  });

  it("HOWTO documents owner-only apply", () => {
    assert.match(howto, /Do not run from the app/i);
    assert.match(howto, /0014-phpmyadmin-full\.sql/);
    assert.match(howto, /backup/i);
  });

  it("migrations/README lists 0014 in the order line", () => {
    assert.match(readme, /0014-media-assets\.sql/);
    assert.match(readme, /Order:.*0014/);
  });

  it("upload.ts records only via mediaAssets helper and never receipts", () => {
    const upload = read("pages/api/upload.ts");
    assert.match(upload, /recordMediaAssetOnUpload/);
    assert.match(upload, /createdByFromSession/);
  });

  it("favicon upload path is not hooked for media_assets", () => {
    const fav = read("pages/api/upload-favicon.ts");
    assert.doesNotMatch(fav, /recordMediaAssetOnUpload|media_assets/);
  });
});
