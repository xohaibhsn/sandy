-- 0013-phpmyadmin-full.sql
-- SANDY-BATCH-72 / PRODUCT-TYPES-01: phpMyAdmin-safe copy of migrations/0013-product-types.sql
-- Literal schema u992747032_sandy. Qualified names. Pre/post verification SELECT.
-- Owner-only. The application NEVER executes this file.
-- Schema only. No backfill. No INSERT/UPDATE/DELETE.

USE `u992747032_sandy`;

-- ========== PRE-CHECK ==========
SELECT DATABASE() AS current_database;

SELECT COLUMN_NAME, TABLE_NAME
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = 'u992747032_sandy'
  AND (
    (TABLE_NAME = 'products' AND COLUMN_NAME = 'product_type')
    OR (TABLE_NAME = 'order_items' AND COLUMN_NAME = 'product_type')
  )
ORDER BY TABLE_NAME, COLUMN_NAME;

-- ========== products.product_type ==========
SET @col_exists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = 'u992747032_sandy'
    AND TABLE_NAME = 'products'
    AND COLUMN_NAME = 'product_type'
);
SET @sql := IF(
  @col_exists = 0,
  'ALTER TABLE `u992747032_sandy`.`products` ADD COLUMN product_type VARCHAR(20) NOT NULL DEFAULT ''physical''',
  'SELECT ''products.product_type already exists'' AS info'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ========== order_items.product_type ==========
SET @col_exists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = 'u992747032_sandy'
    AND TABLE_NAME = 'order_items'
    AND COLUMN_NAME = 'product_type'
);
SET @sql := IF(
  @col_exists = 0,
  'ALTER TABLE `u992747032_sandy`.`order_items` ADD COLUMN product_type VARCHAR(20) NULL',
  'SELECT ''order_items.product_type already exists'' AS info'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ========== VERIFICATION ==========
SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = 'u992747032_sandy'
  AND (
    (TABLE_NAME = 'products' AND COLUMN_NAME = 'product_type')
    OR (TABLE_NAME = 'order_items' AND COLUMN_NAME = 'product_type')
  )
ORDER BY TABLE_NAME, COLUMN_NAME;
