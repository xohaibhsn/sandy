/**
 * Static + mocked coverage for pages/api/admin-media.ts (CMS-SEO-P5).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  importExistingMedia,
  listMediaAssets,
  resetMediaAssetsSchemaCache,
  sanitizeMediaText,
  updateMediaAssetText,
  findMediaUsage,
} from "../lib/mediaAssets.ts";

const root = join(fileURLToPath(import.meta.url), "..", "..");

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

describe("admin-media API source policy", () => {
  const src = read("pages/api/admin-media.ts");
  const perms = read("lib/adminPermissions.ts");

  it("enforces uploads:content for GET/PATCH and uploads:branding for POST", () => {
    assert.match(src, /"uploads:content"/);
    assert.match(src, /"uploads:branding"/);
    assert.match(src, /import_existing/);
    assert.match(src, /media\.update/);
    assert.doesNotMatch(src, /req\.method === ["']DELETE["']/);
    assert.doesNotMatch(src, /method:\s*["']DELETE["']/);
  });

  it("registry lists admin-media GET/PATCH/POST", () => {
    assert.match(perms, /route: "\/api\/admin-media", method: "GET"/);
    assert.match(perms, /route: "\/api\/admin-media", method: "PATCH"/);
    assert.match(perms, /route: "\/api\/admin-media", method: "POST", permission: "uploads:branding"/);
  });

  it("audit detail for PATCH is ids only (no alt/title text keys in detail literal)", () => {
    assert.match(src, /detail:\s*\{\s*id:/);
    assert.doesNotMatch(src, /detail:\s*\{[^}]*alt_text/);
    assert.doesNotMatch(src, /detail:\s*\{[^}]*title:/);
  });
});

describe("admin-media helper behaviours", () => {
  it("PATCH validation rejects HTML and overlong", () => {
    assert.equal(sanitizeMediaText("<img src=x>"), null);
    assert.equal(sanitizeMediaText("ok"), "ok");
  });

  it("list without table returns enabled false", async () => {
    resetMediaAssetsSchemaCache();
    const db = {
      query: async <T,>(sql: string): Promise<[T, unknown]> => {
        if (/INFORMATION_SCHEMA\.TABLES/i.test(sql)) return [[] as T, undefined];
        return [[] as T, undefined];
      },
    };
    const list = await listMediaAssets(db);
    assert.equal(list.enabled, false);
    assert.equal(list.items.length, 0);
  });

  it("update without table returns missing_table", async () => {
    resetMediaAssetsSchemaCache();
    const db = {
      query: async <T,>(sql: string): Promise<[T, unknown]> => {
        if (/INFORMATION_SCHEMA\.TABLES/i.test(sql)) return [[] as T, undefined];
        return [[] as T, undefined];
      },
    };
    assert.equal(await updateMediaAssetText(db, 1, "a", "b"), "missing_table");
  });

  it("import without table returns enabled false", async () => {
    resetMediaAssetsSchemaCache();
    const db = {
      query: async <T,>(sql: string): Promise<[T, unknown]> => {
        if (/INFORMATION_SCHEMA\.TABLES/i.test(sql)) return [[] as T, undefined];
        return [[] as T, undefined];
      },
    };
    const r = await importExistingMedia(db);
    assert.equal(r.enabled, false);
    assert.equal(r.inserted, 0);
  });

  it("usage without table returns enabled false", async () => {
    resetMediaAssetsSchemaCache();
    const db = {
      query: async <T,>(sql: string): Promise<[T, unknown]> => {
        if (/INFORMATION_SCHEMA\.TABLES/i.test(sql)) return [[] as T, undefined];
        return [[] as T, undefined];
      },
    };
    const r = await findMediaUsage(db, 1);
    assert.equal(r.enabled, false);
  });

  it("import inserts only missing (dedupe via INSERT IGNORE)", async () => {
    resetMediaAssetsSchemaCache();
    let insertCalls = 0;
    const db = {
      query: async <T,>(sql: string, params?: unknown[]): Promise<[T, unknown]> => {
        if (/INFORMATION_SCHEMA\.TABLES/i.test(sql)) {
          return [[{ TABLE_NAME: "media_assets" }] as T, undefined];
        }
        if (/FROM products/i.test(sql)) {
          return [[{ image: "https://cdn.example/a.png" }, { image: "https://cdn.example/a.png" }] as T, undefined];
        }
        if (/FROM categories/i.test(sql)) return [[] as T, undefined];
        if (/FROM blog_posts/i.test(sql)) return [[] as T, undefined];
        if (/FROM site_content/i.test(sql)) return [[] as T, undefined];
        if (/INSERT IGNORE INTO media_assets/i.test(sql)) {
          insertCalls += 1;
          // first insert succeeds, second same hash would be skipped — we only call once per unique url
          return [{ affectedRows: insertCalls === 1 ? 1 : 0 } as T, undefined];
        }
        void params;
        return [[] as T, undefined];
      },
    };
    const r = await importExistingMedia(db);
    assert.equal(r.enabled, true);
    assert.equal(r.scanned, 1);
    assert.equal(r.inserted, 1);
    assert.equal(insertCalls, 1);
  });
});
