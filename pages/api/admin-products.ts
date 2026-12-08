import type { NextApiRequest, NextApiResponse } from 'next';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import pool from '../../lib/db';
import { parsePrice } from '../../lib/site';
import { requirePermission } from '../../lib/adminPermissions';
import { sanitizeRichHtml } from '../../lib/richHtmlSanitizer';
import { assertSafeImageUrl, UrlValidationError } from '../../lib/urlValidation';
import { TAX_CONFIG_UNAVAILABLE_MESSAGE, toTaxUnavailable } from '../../lib/taxStore';
import { hasRequiresShippingColumn } from '../../lib/shippingSchema';
import {
  defaultsForType,
  hasProductTypeColumn,
  hasProductTypeColumns,
  isValidProductType,
  normalizeProductType,
  type ProductType,
} from '../../lib/productTypes';
import type { AdminSession } from '../../lib/adminAuth';
import { auditFieldDiff, recordAudit } from '../../lib/auditLog';

/**
 * Optional products.tax_class_id from the product form.
 *  - undefined            => not sent: leave as-is
 *  - null / '' / 0        => default class (NULL => resolved to Physical goods at checkout)
 *  - positive int         => must exist in tax_classes
 */
type TaxClassInput =
  | { ok: true; provided: false }
  | { ok: true; provided: true; value: number | null }
  | { ok: false; error: string; status: number };

async function readTaxClassInput(raw: unknown): Promise<TaxClassInput> {
  if (raw === undefined) return { ok: true, provided: false };
  if (raw === null || raw === '' || raw === 0 || raw === '0') {
    return { ok: true, provided: true, value: null };
  }
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    return { ok: false, error: 'Invalid tax class', status: 400 };
  }
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT id FROM tax_classes WHERE id = ? LIMIT 1',
      [n]
    );
    if (!Array.isArray(rows) || rows.length === 0) {
      return { ok: false, error: 'Invalid tax class', status: 400 };
    }
  } catch (err) {
    toTaxUnavailable(err, 'admin-products:validate tax_class_id');
    return { ok: false, error: TAX_CONFIG_UNAVAILABLE_MESSAGE, status: 503 };
  }
  return { ok: true, provided: true, value: n };
}

/** Separate UPDATE so products without the tax_class_id column keep saving until SQL is applied. */
async function writeProductTaxClass(productId: number, value: number | null): Promise<void> {
  try {
    await pool.query('UPDATE products SET tax_class_id = ? WHERE id = ?', [value, productId]);
  } catch (err) {
    const e = err as { errno?: number; code?: string };
    const missingColumn = e?.errno === 1054 || e?.code === 'ER_BAD_FIELD_ERROR';
    // Clearing to default while the column does not exist yet is a no-op; anything else must surface.
    if (missingColumn && value === null) return;
    throw err;
  }
}

/**
 * Optional products.requires_shipping from the product form (BATCH-12).
 *  - undefined/null/'' => not sent: leave as-is (column default 1 on create)
 *  - 0/1/true/false/'0'/'1' => write it (when the column exists)
 */
function readRequiresShippingInput(
  raw: unknown
): { ok: true; provided: false } | { ok: true; provided: true; value: 0 | 1 } | { ok: false; error: string } {
  if (raw === undefined || raw === null || raw === '') return { ok: true, provided: false };
  if (raw === true || raw === 1 || raw === '1') return { ok: true, provided: true, value: 1 };
  if (raw === false || raw === 0 || raw === '0') return { ok: true, provided: true, value: 0 };
  return { ok: false, error: 'Requires shipping must be 0 or 1' };
}

/**
 * Separate UPDATE (like tax_class_id) so products keep saving before migration 0009 is applied.
 * Returns false when the column does not exist (nothing written, never an error).
 */
async function writeRequiresShipping(productId: number, value: 0 | 1): Promise<boolean> {
  if (!(await hasRequiresShippingColumn(pool))) return false;
  try {
    await pool.query('UPDATE products SET requires_shipping = ? WHERE id = ?', [value, productId]);
    return true;
  } catch (err) {
    const e = err as { errno?: number; code?: string };
    if (e?.errno === 1054 || e?.code === 'ER_BAD_FIELD_ERROR') return false;
    throw err;
  }
}

/**
 * Optional products.product_type (PRODUCT-TYPES-01 / migration 0013).
 *  - undefined/null/'' => not sent: leave as-is (column default physical on create)
 *  - physical|digital|service => write when the column exists
 */
function readProductTypeInput(
  raw: unknown
): { ok: true; provided: false } | { ok: true; provided: true; value: ProductType } | { ok: false; error: string } {
  if (raw === undefined || raw === null || raw === '') return { ok: true, provided: false };
  if (!isValidProductType(raw)) return { ok: false, error: 'Product type must be physical, digital, or service' };
  return { ok: true, provided: true, value: raw };
}

/** Separate UPDATE so products keep saving before migration 0013 is applied. */
async function writeProductType(productId: number, value: ProductType): Promise<boolean> {
  if (!(await hasProductTypeColumn(pool))) return false;
  try {
    await pool.query('UPDATE products SET product_type = ? WHERE id = ?', [value, productId]);
    return true;
  } catch (err) {
    const e = err as { errno?: number; code?: string };
    if (e?.errno === 1054 || e?.code === 'ER_BAD_FIELD_ERROR') return false;
    throw err;
  }
}

function toSlug(value: string): string {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

const MAX_STOCK_QUANTITY = 1_000_000;

type CategoryLookupRow = RowDataPacket & { name: string; active: number };
type ProductInventoryRow = RowDataPacket & {
  category: string | null;
  stock: string | null;
  track_inventory: number | null;
  stock_quantity: number | null;
  // Extra columns read only so the audit log can record a before/after diff.
  name: string | null;
  slug: string | null;
  description: string | null;
  price: number | string | null;
  badge: string | null;
  image: string | null;
  active: number | null;
  short_description: string | null;
  full_description: string | null;
  seo_title: string | null;
  meta_description: string | null;
  focus_keyword: string | null;
  features: string | null;
  og_image: string | null;
};

function normalizeTrackInventory(
  value: unknown
): { ok: true; value: 0 | 1 } | { ok: false; error: string } {
  if (value === true || value === 1 || value === '1') return { ok: true, value: 1 };
  if (value === false || value === 0 || value === '0') return { ok: true, value: 0 };
  return { ok: false, error: 'Track inventory must be 0 or 1' };
}

function normalizeStockQuantity(
  value: unknown
): { ok: true; value: number } | { ok: false; error: string } {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || !Number.isInteger(value) || value < 0 || value > MAX_STOCK_QUANTITY) {
      return { ok: false, error: 'Stock quantity must be a whole number of 0 or greater' };
    }
    return { ok: true, value };
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) {
      return { ok: false, error: 'Stock quantity must be a whole number of 0 or greater' };
    }
    const n = Number(trimmed);
    if (!Number.isInteger(n) || n < 0 || n > MAX_STOCK_QUANTITY) {
      return { ok: false, error: 'Stock quantity must be a whole number of 0 or greater' };
    }
    return { ok: true, value: n };
  }
  return { ok: false, error: 'Stock quantity must be a whole number of 0 or greater' };
}

function projectLegacyStock(args: {
  trackInventory: 0 | 1;
  stockQuantity: number | null;
  existingStock: string | null | undefined;
  wasTracked: boolean;
  isCreate: boolean;
}): string {
  if (args.trackInventory === 1) {
    return String(args.stockQuantity ?? 0);
  }

  // Untracked: preserve existing non-empty legacy marker (e.g. Digital) on no-op / still-untracked.
  if (!args.isCreate && !args.wasTracked) {
    const existing = args.existingStock == null ? '' : String(args.existingStock).trim();
    if (existing !== '') return existing;
  }

  // New untracked, or tracked → untracked, or empty legacy marker.
  return 'Available';
}

async function resolveProductCategory(
  requestedRaw: unknown,
  existingCategory: string | null | undefined,
  isCreate: boolean
): Promise<{ ok: true; category: string } | { ok: false; error: string }> {
  if (typeof requestedRaw !== 'string') {
    return { ok: false, error: 'Please choose an active category' };
  }
  const category = requestedRaw.trim();
  if (!category || category.length > 100) {
    return { ok: false, error: 'Please choose an active category' };
  }

  const [rows] = await pool.query<CategoryLookupRow[]>(
    'SELECT name, active FROM categories WHERE name = ? LIMIT 1',
    [category]
  );
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) {
    return { ok: false, error: 'Please choose an active category' };
  }

  const existing =
    existingCategory == null || existingCategory === undefined
      ? ''
      : String(existingCategory).trim();
  const unchanged = !isCreate && existing !== '' && category === existing;

  if (unchanged) {
    return { ok: true, category };
  }

  if (Number(row.active) === 0) {
    return { ok: false, error: 'Please choose an active category' };
  }

  return { ok: true, category };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  let session: AdminSession | null = null;
  if (req.method === 'GET') {
    session = await requirePermission(req, res, 'products:view');
    if (!session) return;
  } else {
    session = await requirePermission(req, res, 'products:write');
    if (!session) return;
  }
  try {
    if (req.method === 'GET') {
      // Read-only schema flag for ProductTypeField (products:view). Default list unchanged.
      if (req.query.meta === '1') {
        const ready = await hasProductTypeColumns(pool);
        return res.status(200).json({ product_type_ready: ready });
      }
      // Options for the product form tax-class select (any admin role; read-only).
      if (req.query.tax_classes === '1') {
        try {
          const [classRows] = await pool.query(
            'SELECT id, name, slug, active FROM tax_classes ORDER BY sort_order ASC, id ASC'
          );
          return res.status(200).json(Array.isArray(classRows) ? classRows : []);
        } catch (err) {
          toTaxUnavailable(err, 'admin-products:tax_classes');
          return res.status(503).json({ error: TAX_CONFIG_UNAVAILABLE_MESSAGE });
        }
      }
      try {
        const [rows] = await pool.query('SELECT * FROM products ORDER BY id DESC');
        return res.status(200).json(Array.isArray(rows) ? rows : []);
      } catch (err: unknown) {
        console.error('[api/admin-products] GET', (err as { message?: unknown } | null | undefined)?.message || err);
        const [rows] = await pool.query('SELECT * FROM products');
        return res.status(200).json(Array.isArray(rows) ? rows : []);
      }
    }

    if (req.method === 'POST') {
      const { name, description, price, category, badge, image, slug, track_inventory, stock_quantity,
        short_description, full_description, seo_title, meta_description, focus_keyword, features, og_image,
        tax_class_id, requires_shipping, product_type } = req.body;

      const finalSlug = toSlug(slug || name);
      if (!name || !finalSlug) {
        return res.status(400).json({ error: 'Name and slug are required' });
      }

      const taxInput = await readTaxClassInput(tax_class_id);
      if (!taxInput.ok) {
        return res.status(taxInput.status).json({ error: taxInput.error });
      }

      const typeInput = readProductTypeInput(product_type);
      if (!typeInput.ok) {
        return res.status(400).json({ error: typeInput.error });
      }
      const resolvedType = typeInput.provided ? typeInput.value : normalizeProductType(undefined);
      const typeDefaults = defaultsForType(resolvedType);

      const shipInput = readRequiresShippingInput(requires_shipping);
      if (!shipInput.ok) {
        return res.status(400).json({ error: shipInput.error });
      }
      // Digital / service always force requires_shipping = 0 (even if the form sent 1).
      const effectiveShip: 0 | 1 =
        resolvedType === 'digital' || resolvedType === 'service'
          ? 0
          : shipInput.provided
            ? shipInput.value
            : typeDefaults.requires_shipping;

      // New digital/service default track_inventory=0 when type is set; physical keeps form/default 1.
      const trackDefault =
        typeInput.provided && (resolvedType === 'digital' || resolvedType === 'service')
          ? typeDefaults.track_inventory
          : 1;
      const trackResult = normalizeTrackInventory(
        track_inventory === undefined || track_inventory === null ? trackDefault : track_inventory
      );
      if (!trackResult.ok) {
        return res.status(400).json({ error: trackResult.error });
      }
      const trackInventory = trackResult.value;

      let stockQuantity: number | null = null;
      if (trackInventory === 1) {
        const qtySource =
          stock_quantity === undefined || stock_quantity === null || stock_quantity === ''
            ? 0
            : stock_quantity;
        const qtyResult = normalizeStockQuantity(qtySource);
        if (!qtyResult.ok) {
          return res.status(400).json({ error: qtyResult.error });
        }
        stockQuantity = qtyResult.value;
      }

      const legacyStock = projectLegacyStock({
        trackInventory,
        stockQuantity,
        existingStock: null,
        wasTracked: false,
        isCreate: true,
      });

      const numericPrice = parsePrice(price);
      const categoryResult = await resolveProductCategory(category, null, true);
      if (!categoryResult.ok) {
        return res.status(400).json({ error: categoryResult.error });
      }
      const finalCategory = categoryResult.category;
      const finalSeoTitle = (seo_title || '').trim() || name;
      const finalMetaDesc = (meta_description || '').trim() || (short_description || '').trim() || '';
      const safeDescription = sanitizeRichHtml(description || '');
      const safeShortDescription = sanitizeRichHtml(short_description || '');
      const safeFullDescription = sanitizeRichHtml(full_description || '');
      const safeImage = assertSafeImageUrl(image ?? '');
      const safeOgImage = assertSafeImageUrl(og_image ?? '');

      try {
        const [result] = await pool.query<ResultSetHeader>(
          `INSERT INTO products (name, slug, description, price, category, badge, image, stock, track_inventory, stock_quantity, active,
            short_description, full_description, seo_title, meta_description, focus_keyword, features, og_image)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)`,
          [name, finalSlug, safeDescription, numericPrice, finalCategory, badge || null, safeImage || null, legacyStock,
           trackInventory, stockQuantity,
           safeShortDescription, safeFullDescription, finalSeoTitle, finalMetaDesc,
           focus_keyword || '', features || '', safeOgImage]
        );
        // Product row is committed at this point: audit now (even if the optional tax-class write below 503s).
        await recordAudit(pool, {
          actor: session!,
          action: 'create',
          entityType: 'product',
          entityId: Number(result.insertId),
          summary: `Created product "${String(name).slice(0, 120)}"`,
          detail: {
            name,
            slug: finalSlug,
            price: numericPrice,
            category: finalCategory,
            badge: badge || null,
            track_inventory: trackInventory,
            stock_quantity: stockQuantity,
            description: safeDescription,
            tax_class_id: taxInput.provided ? taxInput.value : undefined,
            requires_shipping: effectiveShip,
            product_type: typeInput.provided ? typeInput.value : undefined,
          },
          req,
        });
        if (taxInput.provided && taxInput.value !== null) {
          try {
            await writeProductTaxClass(Number(result.insertId), taxInput.value);
          } catch (taxErr) {
            toTaxUnavailable(taxErr, 'admin-products:POST tax_class_id');
            return res.status(503).json({
              error: 'Product was created but its tax class could not be saved. Tax configuration unavailable.',
              id: result.insertId,
            });
          }
        }
        if (typeInput.provided) {
          await writeProductType(Number(result.insertId), typeInput.value);
        }
        // Default is 1 (ships); write 0 for digital/service or when the form sent 0.
        if (effectiveShip === 0) {
          await writeRequiresShipping(Number(result.insertId), 0);
        }
        return res.status(200).json({ success: true, id: result.insertId, slug: finalSlug });
      } catch (err: unknown) {
        if ((err as { code?: unknown } | null | undefined)?.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({ error: 'Slug already exists. Choose a different URL slug.' });
        }
        throw err;
      }
    }

    if (req.method === 'PUT') {
      const { id, name, description, price, category, badge, image, active, slug, track_inventory, stock_quantity,
        short_description, full_description, seo_title, meta_description, focus_keyword, features, og_image,
        tax_class_id, requires_shipping, product_type } = req.body;

      const finalSlug = toSlug(slug || name);
      if (!id || !name || !finalSlug) {
        return res.status(400).json({ error: 'id, name and slug are required' });
      }

      const taxInput = await readTaxClassInput(tax_class_id);
      if (!taxInput.ok) {
        return res.status(taxInput.status).json({ error: taxInput.error });
      }

      const typeInput = readProductTypeInput(product_type);
      if (!typeInput.ok) {
        return res.status(400).json({ error: typeInput.error });
      }

      const shipInput = readRequiresShippingInput(requires_shipping);
      if (!shipInput.ok) {
        return res.status(400).json({ error: shipInput.error });
      }
      // Digital / service always force requires_shipping = 0 when type is being set.
      const forceNoShip =
        typeInput.provided && (typeInput.value === 'digital' || typeInput.value === 'service');

      const numericPrice = parsePrice(price);
      const [existingRows] = await pool.query<ProductInventoryRow[]>(
        `SELECT category, stock, track_inventory, stock_quantity, name, slug, description, price, badge, image, active,
                short_description, full_description, seo_title, meta_description, focus_keyword, features, og_image
         FROM products WHERE id = ? LIMIT 1`,
        [id]
      );
      const existingProduct = Array.isArray(existingRows) ? existingRows[0] : null;
      if (!existingProduct) {
        return res.status(404).json({ error: 'Product not found' });
      }

      const wasTracked = Number(existingProduct.track_inventory) === 1;
      let trackInventory: 0 | 1;
      if (track_inventory === undefined || track_inventory === null) {
        trackInventory = wasTracked ? 1 : 0;
      } else {
        const trackResult = normalizeTrackInventory(track_inventory);
        if (!trackResult.ok) {
          return res.status(400).json({ error: trackResult.error });
        }
        trackInventory = trackResult.value;
      }

      let stockQuantity: number | null = null;
      if (trackInventory === 1) {
        if (stock_quantity === undefined || stock_quantity === null || stock_quantity === '') {
          if (wasTracked && existingProduct.stock_quantity != null) {
            const preserved = normalizeStockQuantity(existingProduct.stock_quantity);
            if (!preserved.ok) {
              return res.status(400).json({ error: preserved.error });
            }
            stockQuantity = preserved.value;
          } else {
            return res.status(400).json({ error: 'Stock quantity must be a whole number of 0 or greater' });
          }
        } else {
          const qtyResult = normalizeStockQuantity(stock_quantity);
          if (!qtyResult.ok) {
            return res.status(400).json({ error: qtyResult.error });
          }
          stockQuantity = qtyResult.value;
        }
      }

      const legacyStock = projectLegacyStock({
        trackInventory,
        stockQuantity,
        existingStock: existingProduct.stock,
        wasTracked,
        isCreate: false,
      });

      const categoryResult = await resolveProductCategory(
        category,
        existingProduct.category,
        false
      );
      if (!categoryResult.ok) {
        return res.status(400).json({ error: categoryResult.error });
      }
      const finalCategory = categoryResult.category;
      const finalSeoTitle = (seo_title || '').trim() || name;
      const finalMetaDesc = (meta_description || '').trim() || (short_description || '').trim() || '';
      const safeDescription = sanitizeRichHtml(description || '');
      const safeShortDescription = sanitizeRichHtml(short_description || '');
      const safeFullDescription = sanitizeRichHtml(full_description || '');
      const safeImage = assertSafeImageUrl(image ?? '');
      const safeOgImage = assertSafeImageUrl(og_image ?? '');

      try {
        await pool.query(
          `UPDATE products SET name=?, slug=?, description=?, price=?, category=?, badge=?, image=?, stock=?, track_inventory=?, stock_quantity=?, active=?,
            short_description=?, full_description=?, seo_title=?, meta_description=?, focus_keyword=?, features=?, og_image=?
           WHERE id=?`,
          [name, finalSlug, safeDescription, numericPrice, finalCategory, badge || null, safeImage || null, legacyStock,
           trackInventory, stockQuantity, active ?? 1,
           safeShortDescription, safeFullDescription, finalSeoTitle, finalMetaDesc,
           focus_keyword || '', features || '', safeOgImage, id]
        );
        // Main UPDATE is committed: audit now (even if the optional tax-class write below 503s).
        await recordAudit(pool, {
          actor: session!,
          action: 'update',
          entityType: 'product',
          entityId: Number(id),
          summary: `Updated product "${String(name).slice(0, 120)}"`,
          detail: {
            changes: auditFieldDiff(
              {
                name: existingProduct.name,
                slug: existingProduct.slug,
                description: existingProduct.description,
                price: Number(existingProduct.price),
                category: existingProduct.category,
                badge: existingProduct.badge || null,
                image: existingProduct.image || null,
                stock: existingProduct.stock,
                track_inventory: Number(existingProduct.track_inventory) === 1 ? 1 : 0,
                stock_quantity:
                  existingProduct.stock_quantity == null ? null : Number(existingProduct.stock_quantity),
                active: Number(existingProduct.active) === 0 ? 0 : 1,
                short_description: existingProduct.short_description,
                full_description: existingProduct.full_description,
                seo_title: existingProduct.seo_title,
                meta_description: existingProduct.meta_description,
                focus_keyword: existingProduct.focus_keyword,
                features: existingProduct.features,
                og_image: existingProduct.og_image,
              },
              {
                name,
                slug: finalSlug,
                description: safeDescription,
                price: Number(numericPrice),
                category: finalCategory,
                badge: badge || null,
                image: safeImage || null,
                stock: legacyStock,
                track_inventory: trackInventory,
                stock_quantity: stockQuantity,
                active: Number(active ?? 1) === 0 ? 0 : 1,
                short_description: safeShortDescription,
                full_description: safeFullDescription,
                seo_title: finalSeoTitle,
                meta_description: finalMetaDesc,
                focus_keyword: focus_keyword || '',
                features: features || '',
                og_image: safeOgImage,
              }
            ),
            requested: {
              tax_class_id: taxInput.provided ? taxInput.value : undefined,
              requires_shipping: forceNoShip ? 0 : shipInput.provided ? shipInput.value : undefined,
              product_type: typeInput.provided ? typeInput.value : undefined,
            },
          },
          req,
        });
        if (taxInput.provided) {
          try {
            await writeProductTaxClass(Number(id), taxInput.value);
          } catch (taxErr) {
            toTaxUnavailable(taxErr, 'admin-products:PUT tax_class_id');
            return res.status(503).json({
              error: 'Product was saved but its tax class could not be updated. Tax configuration unavailable.',
            });
          }
        }
        if (typeInput.provided) {
          await writeProductType(Number(id), typeInput.value);
        }
        if (forceNoShip) {
          await writeRequiresShipping(Number(id), 0);
        } else if (shipInput.provided) {
          await writeRequiresShipping(Number(id), shipInput.value);
        }
        return res.status(200).json({ success: true, slug: finalSlug });
      } catch (err: unknown) {
        if ((err as { code?: unknown } | null | undefined)?.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({ error: 'Slug already exists. Choose a different URL slug.' });
        }
        throw err;
      }
    }


    if (req.method === 'PATCH') {
      const { id, active } = req.body || {};
      const productId = typeof id === 'number' ? id : Number(id);
      if (!Number.isInteger(productId) || productId <= 0) {
        return res.status(400).json({ error: 'Valid product id is required' });
      }

      let normalized = null;
      if (active === true || active === 1 || active === '1') normalized = 1;
      else if (active === false || active === 0 || active === '0') normalized = 0;
      if (normalized === null) {
        return res.status(400).json({ error: 'active must be 0 or 1' });
      }

      const [beforeActiveRows] = await pool.query<RowDataPacket[]>(
        'SELECT name, active FROM products WHERE id = ? LIMIT 1',
        [productId]
      );
      const beforeActive = Array.isArray(beforeActiveRows) ? beforeActiveRows[0] : null;
      const updateResult = await pool.query(
        'UPDATE products SET active = ? WHERE id = ?',
        [normalized, productId]
      );
      const result = Array.isArray(updateResult) ? updateResult[0] as { affectedRows?: number } : updateResult as { affectedRows?: number };
      if (!result || result.affectedRows === 0) {
        return res.status(404).json({ error: 'Product not found' });
      }
      await recordAudit(pool, {
        actor: session!,
        action: 'status_change',
        entityType: 'product',
        entityId: productId,
        summary: `${normalized === 1 ? 'Activated' : 'Deactivated'} product "${String(beforeActive?.name ?? productId).slice(0, 120)}"`,
        detail: {
          changes: {
            active: { from: beforeActive ? (Number(beforeActive.active) === 0 ? 0 : 1) : null, to: normalized },
          },
        },
        req,
      });
      return res.status(200).json({ success: true, id: productId, active: normalized });
    }

    if (req.method === 'DELETE') {
      const { id } = req.query;
      const [beforeRows] = await pool.query<RowDataPacket[]>('SELECT name, slug FROM products WHERE id = ? LIMIT 1', [id]);
      const before = Array.isArray(beforeRows) ? beforeRows[0] : null;
      await pool.query('DELETE FROM products WHERE id = ?', [id]);
      if (before) {
        await recordAudit(pool, {
          actor: session!,
          action: 'delete',
          entityType: 'product',
          entityId: String(id),
          summary: `Deleted product "${String(before.name ?? id).slice(0, 120)}"`,
          detail: { name: before.name, slug: before.slug },
          req,
        });
      }
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error: unknown) {
    if (error instanceof UrlValidationError) {
      return res.status(400).json({ error: 'Invalid URL or path' });
    }
    const errInfo = error as { code?: unknown; message?: unknown } | null | undefined;
    const code = errInfo?.code || '';
    if (code === 'ER_ACCESS_DENIED_ERROR' || /access denied/i.test(String(errInfo?.message || ''))) {
      return res.status(500).json({
        error: 'Database connection failed. On Hostinger set DB_HOST to 127.0.0.1 (not srvXXX.hstgr.io).',
      });
    }
    console.error('[api/admin-products] request failed', errInfo?.code || 'unknown');
    return res.status(500).json({ error: 'Server error' });
  }
}
