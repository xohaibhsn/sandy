# Owner: run media_assets migration (0014)

**Do not run from the app.** Owner-only in phpMyAdmin. Take a backup first. The app never runs DDL.

0014 is **schema only**. It seeds nothing and backfills nothing. Until applied, uploads behave exactly as today (no library insert, no error), the Media Library tab shows “Run migration 0014 to enable the media library”, and “Choose from library” pickers stay hidden. After apply, new public uploads are recorded and Import existing images can backfill URLs already stored in the DB (no Cloudinary API).

## 1. Backup

1. Open phpMyAdmin and select database **`u992747032_sandy`**.
2. Confirm the page heading names the **DATABASE** `u992747032_sandy` (not `information_schema`).
3. Use the **database-level Export** (not a single-table export).
4. Save a full SQL dump to `Web Dev\sandy-db-backups` with a timestamp in the filename.

## 2. Precheck (read-only)

0013 (product types) should already be applied on production.

1. Still on database **`u992747032_sandy`**.
2. Run the `PRE-CHECK` section at the top of `0014-phpmyadmin-full.sql`.
3. Expect on a first-time run: `media_assets` **not** listed.
4. If the table already exists, 0014 is still safe (idempotent).

## 3. Apply 0014

1. Confirm the heading still names **DATABASE `u992747032_sandy`**.
2. Import `0014-phpmyadmin-full.sql` via the **database-level Import** (UTF-8).
3. Alternatively run `migrations/0014-media-assets.sql` from the repo (it uses `DATABASE()`; prefer the phpMyAdmin file on Hostinger).
4. Re-run is a no-op.

## 4. Confirm (verification SELECT at end of the file)

Expect columns including: `id`, `url`, `url_hash`, `public_id`, `folder`, `mime`, `width`, `height`, `bytes`, `alt_text`, `title`, `source`, `created_by`, `created_at`, `updated_at`.

## 5. After apply

- Media Library tab lists assets; search / folder filter / alt editing / “Used in” work.
- Product / Category / Blog image fields show “Choose from library”.
- Super Admin can run **Import existing images** once to register URLs already in products, categories, blog, and site image settings (receipts never imported).
