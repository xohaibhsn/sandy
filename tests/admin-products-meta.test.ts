// @ts-nocheck
/**
 * POLISH-01: GET /api/admin-products?meta=1 schema flag (fake pool, no real DB).
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import path from "node:path";
import { registerHooks } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";
import { describe, it, before } from "node:test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

if (!process.env.ADMIN_PASSWORD && !process.env.ADMIN_PASSWORD_SHA256 && !process.env.ADMIN_PASSWORD_HASH) {
  process.env.ADMIN_PASSWORD = ["MetaTestMaster", crypto.randomBytes(6).toString("hex")].join("");
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\.[mc]?[jt]sx?$/.test(specifier)) {
      try {
        return nextResolve(`${specifier}.ts`, context);
      } catch {
        /* fall through */
      }
    }
    return nextResolve(specifier, context);
  },
});

const token = "a".repeat(64);
const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
let productTypePresent = true;
let lastListSql = "";

globalThis._mysqlPool = {
  query: async (sql, params = []) => {
    const text = String(sql);
    if (/FROM admin_sessions/i.test(text) && /SELECT/i.test(text)) {
      if (String(params[0]) !== tokenHash) return [[], []];
      return [[{ id: 1, staff_id: null, is_master: 1, role: "super_admin", name: "meta-sa" }], []];
    }
    if (/INFORMATION_SCHEMA\.COLUMNS/i.test(text)) {
      const table = String(params[0] || "");
      if (!productTypePresent) return [[], []];
      if (table === "products") return [[{ COLUMN_NAME: "product_type" }], []];
      if (table === "order_items") return [[{ COLUMN_NAME: "product_type" }], []];
      return [[], []];
    }
    if (/SELECT \* FROM products/i.test(text)) {
      lastListSql = text;
      return [[{ id: 1, name: "Phone Case", slug: "phone-case" }], []];
    }
    return [[], []];
  },
  getConnection: async () => {
    throw new Error("no connection in meta unit test");
  },
};

function makeReq(method, url, authed) {
  const u = new URL(url, "http://meta.test");
  const query = {};
  for (const [k, v] of u.searchParams) query[k] = v;
  return {
    method,
    url: `${u.pathname}${u.search}`,
    query,
    headers: { host: "meta.test", "x-forwarded-for": "10.0.0.8" },
    cookies: authed ? { sAdminSession: token } : {},
    body: undefined,
    socket: { remoteAddress: "127.0.0.1" },
  };
}

function makeRes() {
  const res = {
    statusCode: 200,
    body: undefined,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    setHeader(k, v) {
      this.headers[k] = v;
    },
    end() {
      return this;
    },
  };
  return res;
}

let handler;

describe("admin-products ?meta=1", () => {
  before(async () => {
    // Reset product-type probe cache between readiness flips
    const pt = await import(pathToFileURL(path.join(root, "lib/productTypes.ts")).href);
    if (typeof pt.resetProductTypeSchemaCache === "function") {
      pt.resetProductTypeSchemaCache();
    }
    const mod = await import(pathToFileURL(path.join(root, "pages/api/admin-products.ts")).href);
    handler = mod.default;
  });

  it("anonymous → 401 or 403", async () => {
    const res = makeRes();
    await handler(makeReq("GET", "/api/admin-products?meta=1", false), res);
    assert.ok(res.statusCode === 401 || res.statusCode === 403, `got ${res.statusCode}`);
  });

  it("authed meta ready true", async () => {
    const pt = await import(pathToFileURL(path.join(root, "lib/productTypes.ts")).href);
    pt.resetProductTypeSchemaCache();
    productTypePresent = true;
    const res = makeRes();
    await handler(makeReq("GET", "/api/admin-products?meta=1", true), res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, { product_type_ready: true });
  });

  it("authed meta ready false", async () => {
    const pt = await import(pathToFileURL(path.join(root, "lib/productTypes.ts")).href);
    pt.resetProductTypeSchemaCache();
    productTypePresent = false;
    const res = makeRes();
    await handler(makeReq("GET", "/api/admin-products?meta=1", true), res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, { product_type_ready: false });
  });

  it("default list remains a product array (unchanged shape)", async () => {
    productTypePresent = true;
    const res = makeRes();
    await handler(makeReq("GET", "/api/admin-products", true), res);
    assert.equal(res.statusCode, 200);
    assert.ok(Array.isArray(res.body));
    assert.equal(res.body[0].id, 1);
    assert.ok(/SELECT \* FROM products/i.test(lastListSql));
    assert.equal(Object.prototype.hasOwnProperty.call(res.body, "product_type_ready"), false);
  });
});
