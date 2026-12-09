-- 0014-phpmyadmin-full.sql
-- SANDY-BATCH-83 / CMS-SEO-P5: phpMyAdmin-safe copy of migrations/0014-media-assets.sql
-- Literal schema u992747032_sandy. Qualified names. Pre/post verification SELECT.
-- Owner-only. The application NEVER executes this file.
-- Schema only. No backfill. No INSERT/UPDATE/DELETE.

USE `u992747032_sandy`;

-- ========== PRE-CHECK ==========
SELECT DATABASE() AS current_database;

SELECT TABLE_NAME
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = 'u992747032_sandy'
  AND TABLE_NAME = 'media_assets';

-- ========== media_assets ==========
CREATE TABLE IF NOT EXISTS `u992747032_sandy`.`media_assets` (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  url VARCHAR(1024) NOT NULL,
  url_hash CHAR(64) NOT NULL,
  public_id VARCHAR(255) NULL,
  folder VARCHAR(64) NOT NULL,
  mime VARCHAR(64) NULL,
  width INT NULL,
  height INT NULL,
  bytes INT NULL,
  alt_text VARCHAR(255) NOT NULL DEFAULT '',
  title VARCHAR(255) NOT NULL DEFAULT '',
  source ENUM('upload','import') NOT NULL DEFAULT 'upload',
  created_by VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_media_assets_url_hash (url_hash),
  KEY idx_media_assets_folder (folder),
  KEY idx_media_assets_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========== VERIFICATION ==========
SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT, COLUMN_KEY
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = 'u992747032_sandy'
  AND TABLE_NAME = 'media_assets'
ORDER BY ORDINAL_POSITION;
