-- 0013-product-types.sql
-- SANDY-BATCH-72 / PRODUCT-TYPES-01: products.product_type + order_items.product_type snapshot.
-- Guarded / idempotent (INFORMATION_SCHEMA + PREPARE). No backfill. No data statements.
-- Owner-run on production via owner/0013-phpmyadmin-full.sql. The application NEVER executes this file.
-- Local QA bootstrap (scripts/qa/local-db-bootstrap.mjs) may apply it against sandy_local* on 127.0.0.1:3307 only.

-- ========== products.product_type (default physical) ==========
SET @col_exists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'products'
    AND COLUMN_NAME = 'product_type'
);
SET @sql := IF(
  @col_exists = 0,
  'ALTER TABLE products ADD COLUMN product_type VARCHAR(20) NOT NULL DEFAULT ''physical''',
  'SELECT ''products.product_type already exists'' AS info'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ========== order_items.product_type (nullable snapshot at order time) ==========
SET @col_exists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'order_items'
    AND COLUMN_NAME = 'product_type'
);
SET @sql := IF(
  @col_exists = 0,
  'ALTER TABLE order_items ADD COLUMN product_type VARCHAR(20) NULL',
  'SELECT ''order_items.product_type already exists'' AS info'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
