-- 0014-media-assets.sql
-- SANDY-BATCH-83 / CMS-SEO-P5 (D97): media_assets library (alt text, picker, import).
-- Guarded / idempotent CREATE TABLE IF NOT EXISTS. No data statements. No backfill.
-- Owner-run on production via owner/0014-phpmyadmin-full.sql. The application NEVER executes this file.
-- Local QA bootstrap (scripts/qa/local-db-bootstrap.mjs) may apply it against sandy_local* on 127.0.0.1:3307 only.
-- Until applied: uploads behave as today (no insert); Media Library shows an enablement note; pickers stay hidden.

-- ========== PRE-CHECK ==========
SELECT DATABASE() AS current_database;
SELECT TABLE_NAME
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'media_assets';

-- ========== media_assets ==========
CREATE TABLE IF NOT EXISTS media_assets (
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
