# Owner: run product-types migration (0013)

**Do not run from the app.** Owner-only in phpMyAdmin. Take a backup first. The app never runs DDL.

0013 is **schema only**. It seeds nothing and backfills nothing. Until applied, the app treats every product as physical (schema-safe probe) and the admin product form shows “Run migration 0013 to enable product types”.

## 1. Backup

1. Open phpMyAdmin and select database **`u992747032_sandy`**.
2. Confirm the page heading names the **DATABASE** `u992747032_sandy` (not `information_schema`).
3. Use the **database-level Export** (not a single-table export).
4. Save a full SQL dump to `Web Dev\sandy-db-backups` with a timestamp in the filename.

## 2. Precheck (read-only)

0012 (tax schema) should already be applied on production.

1. Still on database **`u992747032_sandy`**.
2. Run the `PRE-CHECK` section at the top of `0013-phpmyadmin-full.sql`.
3. Expect on a first-time run: the two `product_type` columns **not** listed.
4. If both columns already exist, 0013 is still safe (idempotent).

## 3. Apply 0013

1. Confirm the heading still names **DATABASE `u992747032_sandy`**.
2. Import `0013-phpmyadmin-full.sql` via the **database-level Import** (UTF-8).
3. Alternatively run `migrations/0013-product-types.sql` from the repo (it uses `DATABASE()`; prefer the phpMyAdmin file on Hostinger).
4. Re-run is a no-op.

## 4. Confirm (verification SELECT at end of the file)

Expect two rows:

| TABLE_NAME   | COLUMN_NAME   | notes                                      |
|--------------|---------------|--------------------------------------------|
| order_items  | product_type  | `VARCHAR(20) NULL` (snapshot at order time)|
| products     | product_type  | `VARCHAR(20) NOT NULL DEFAULT 'physical'`  |

## 5. After apply

- Admin product form shows the Physical / Digital / Service selector.
- Existing products keep the default `physical` (no behaviour change).
- New digital / service products can be created from admin.
