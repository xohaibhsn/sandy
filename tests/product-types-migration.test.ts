/**
 * Static checks for PRODUCT-TYPES-01 migration 0013 artifacts.
 * No DB. No network.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(import.meta.url), "..", "..");

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

describe("0013 product-types migration static checks", () => {
  const mig = read("migrations/0013-product-types.sql");
  const owner = read("owner/0013-phpmyadmin-full.sql");
  const howto = read("owner/HOWTO-0013.md");
  const readme = read("migrations/README.md");

  it("migration is guarded + idempotent (INFORMATION_SCHEMA + PREPARE)", () => {
    assert.match(mig, /INFORMATION_SCHEMA\.COLUMNS/);
    assert.match(mig, /PREPARE stmt FROM @sql/);
    assert.match(mig, /products\.product_type/);
    assert.match(mig, /order_items\.product_type/);
    assert.match(mig, /DEFAULT ''physical''/);
    assert.match(mig, /already exists/);
    assert.match(mig, /No backfill/i);
    // No data DML statements (comments may mention "No backfill").
    assert.doesNotMatch(mig, /^\s*INSERT\b/im);
    assert.doesNotMatch(mig, /^\s*UPDATE\b/im);
    assert.doesNotMatch(mig, /^\s*DELETE\b/im);
  });

  it("owner phpMyAdmin file uses qualified schema and verification SELECT", () => {
    assert.match(owner, /USE `u992747032_sandy`/);
    assert.match(owner, /u992747032_sandy`\.`products`/);
    assert.match(owner, /u992747032_sandy`\.`order_items`/);
    assert.match(owner, /VERIFICATION/);
    assert.match(owner, /COLUMN_DEFAULT/);
  });

  it("HOWTO documents owner-only apply and no app DDL", () => {
    assert.match(howto, /Do not run from the app/i);
    assert.match(howto, /0013-phpmyadmin-full\.sql/);
    assert.match(howto, /physical/);
  });

  it("migrations/README lists 0013 and includes it in the order line", () => {
    assert.match(readme, /0013-product-types\.sql/);
    assert.match(readme, /PRODUCT-TYPES-01/);
    assert.match(readme, /Order:.*0013/);
  });

  it("lib/productTypes.ts probes both columns", () => {
    const lib = read("lib/productTypes.ts");
    assert.match(lib, /hasProductTypeColumn/);
    assert.match(lib, /hasOrderItemProductTypeColumn/);
    assert.match(lib, /NEGATIVE_RECHECK_MS/);
    assert.match(lib, /digital_cod_enabled/);
  });
});
