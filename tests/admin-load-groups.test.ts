import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("admin load groups + db pool (F95)", () => {
  it("db pool keeps connectionLimit 3 and queueLimit 50", () => {
    const src = readFileSync(path.join(process.cwd(), "lib/db.ts"), "utf8");
    assert.match(src, /connectionLimit:\s*3/);
    assert.match(src, /queueLimit:\s*50/);
    assert.doesNotMatch(src, /queueLimit:\s*0\b/);
    assert.doesNotMatch(src, /queueLimit:\s*5\b/);
  });

  it("sidhu boot stages loaders in three sequential Promise.all groups", () => {
    const src = readFileSync(path.join(process.cwd(), "app/sidhu/page.tsx"), "utf8");
    // G1
    assert.match(
      src,
      /Promise\.all\(\[loadProducts\(\),\s*loadOrders\(\),\s*loadPendingBadge\(\),\s*loadRecentOrders\(\)\]\)/
    );
    // G2
    assert.match(
      src,
      /Promise\.all\(\[loadCustomers\(1\),\s*loadCategories\(\),\s*loadCoupons\(\),\s*loadBlog\(\)\]\)/
    );
    // G3 includes sections/faqs and site-content; staff only for super_admin
    assert.match(src, /loadSections\("home"\)/);
    assert.match(src, /loadFaqs\(\)/);
    assert.match(src, /adminRole === "super_admin"\) g3\.push\(loadStaff\(\)\)/);
    assert.match(src, /site-content\?page=all/);
    // still role-gated: writers must not hit catalogue endpoints
    assert.match(src, /adminRole === "super_admin" \|\| adminRole === "manager"/);
  });
});
