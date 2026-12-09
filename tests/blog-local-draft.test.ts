import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { installTsResolveHook } from "./orders-test-support.mjs";

installTsResolveHook();

const {
  BLOG_DRAFT_MAX_BYTES,
  blogDraftKey,
  clearBlogDraft,
  isDraftNewer,
  readBlogDraft,
  writeBlogDraft,
} = await import("../lib/blogLocalDraft.ts");

function memoryStorage(): {
  store: Map<string, string>;
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
} {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (k) => (store.has(k) ? store.get(k)! : null),
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
}

describe("blogLocalDraft", () => {
  it("save/restore/clear round-trip", () => {
    const s = memoryStorage();
    const w = writeBlogDraft(s, "new", { title: "Hello" }, 1000);
    assert.equal(w.ok, true);
    const read = readBlogDraft(s, "new");
    assert.equal(read?.form.title, "Hello");
    assert.equal(read?.savedAt, 1000);
    assert.equal(isDraftNewer(read, 900), true);
    assert.equal(isDraftNewer(read, 1000), false);
    clearBlogDraft(s, "new");
    assert.equal(readBlogDraft(s, "new"), null);
  });

  it("rejects oversized payloads", () => {
    const s = memoryStorage();
    const big = { body: "x".repeat(BLOG_DRAFT_MAX_BYTES) };
    const w = writeBlogDraft(s, 7, big, 1);
    assert.equal(w.ok, false);
    if (!w.ok) assert.equal(w.reason, "too_large");
  });

  it("quota/disabled errors do not throw", () => {
    const s = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError quota");
      },
      removeItem: () => {
        throw new Error("disabled");
      },
    };
    const w = writeBlogDraft(s, "new", { title: "t" }, 1);
    assert.equal(w.ok, false);
    if (!w.ok) assert.equal(w.reason, "quota");
    clearBlogDraft(s, "new");
    assert.equal(blogDraftKey(12), "sy-blog-draft:12");
  });
});
