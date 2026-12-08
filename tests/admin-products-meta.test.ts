/**
 * POLISH-01: GET /api/admin-products?meta=1 schema flag (fake pool, no real DB).
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { describe, it, before } from "node:test";
import { installTsResolveHook } from "./orders-test-support.mjs";

installTsResolveHook();

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

if (!process.env.ADMIN_PASSWORD && !process.env.ADMIN_PASSWORD_SHA256 && !process.env.ADMIN_PASSWORD_HASH) {
  process.env.ADMIN_PASSWORD = ["MetaTestMaster", crypto.randomBytes(6).toString("hex")].join("");
}

const token = "a".repeat(64);
const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
let productTypePresent = true;
let lastListSql = "";

type SqlResult = [unknown[], unknown[]?];

const fakePool = {
  query: async (sql: string | unknown, params: unknown[] = []): Promise<SqlResult> => {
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
(globalThis as { _mysqlPool?: typeof fakePool })._mysqlPool = fakePool;

type MockReq = {
  method: string;
  url: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  cookies: Record<string, string>;
  body: undefined;
  socket: { remoteAddress: string };
};

function makeReq(method: string, url: string, authed: boolean): MockReq {
  const u = new URL(url, "http://meta.test");
  const query: Record<string, string> = {};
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

type MockRes = {
  statusCode: number;
  body: unknown;
  headers: Record<string, unknown>;
  status: (code: number) => MockRes;
  json: (payload: unknown) => MockRes;
  setHeader: (k: string, v: unknown) => void;
  end: () => MockRes;
};

function makeRes(): MockRes {
  const res: MockRes = {
    statusCode: 200,
    body: undefined,
    headers: {},
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
    setHeader(k: string, v: unknown) {
      this.headers[k] = v;
    },
    end() {
      return this;
    },
  };
  return res;
}

type AdminProductsHandler = (req: MockReq, res: MockRes) => Promise<unknown> | unknown;
let handler: AdminProductsHandler;

describe("admin-products ?meta=1", () => {
  before(async () => {
    // Reset product-type probe cache between readiness flips
    const pt = await import(pathToFileURL(path.join(root, "lib/productTypes.ts")).href) as {
      resetProductTypeSchemaCache?: () => void;
    };
    if (typeof pt.resetProductTypeSchemaCache === "function") {
      pt.resetProductTypeSchemaCache();
    }
    const mod = await import(pathToFileURL(path.join(root, "pages/api/admin-products.ts")).href) as {
      default: AdminProductsHandler;
    };
    handler = mod.default;
  });

  it("anonymous → 401 or 403", async () => {
    const res = makeRes();
    await handler(makeReq("GET", "/api/admin-products?meta=1", false), res);
    assert.ok(res.statusCode === 401 || res.statusCode === 403, `got ${res.statusCode}`);
  });

  it("authed meta ready true", async () => {
    const pt = await import(pathToFileURL(path.join(root, "lib/productTypes.ts")).href) as {
      resetProductTypeSchemaCache: () => void;
    };
    pt.resetProductTypeSchemaCache();
    productTypePresent = true;
    const res = makeRes();
    await handler(makeReq("GET", "/api/admin-products?meta=1", true), res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, { product_type_ready: true });
  });

  it("authed meta ready false", async () => {
    const pt = await import(pathToFileURL(path.join(root, "lib/productTypes.ts")).href) as {
      resetProductTypeSchemaCache: () => void;
    };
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
    const rows = res.body as Array<{ id: number }>;
    assert.equal(rows[0].id, 1);
    assert.ok(/SELECT \* FROM products/i.test(lastListSql));
    assert.equal(Object.prototype.hasOwnProperty.call(res.body, "product_type_ready"), false);
  });
});
