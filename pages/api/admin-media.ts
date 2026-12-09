/**
 * Admin media library API (CMS-SEO-P5 / migration 0014).
 * GET list/usage: uploads:content (SA,M,W — anyone who can upload public content images).
 * PATCH alt/title: uploads:content.
 * POST import_existing: uploads:branding (super_admin only).
 * Schema-safe: missing table → enabled:false, no 5xx.
 * Receipts never listed. No DELETE.
 */
import type { NextApiRequest, NextApiResponse } from "next";
import pool from "../../lib/db";
import { requirePermission } from "../../lib/adminPermissions";
import { recordAudit } from "../../lib/auditLog";
import {
  MEDIA_LIBRARY_NOTE,
  findMediaUsage,
  importExistingMedia,
  listMediaAssets,
  sanitizeMediaText,
  updateMediaAssetText,
} from "../../lib/mediaAssets";

function setNoStore(res: NextApiResponse) {
  res.setHeader("Cache-Control", "private, no-store, max-age=0");
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  setNoStore(res);

  if (req.method === "GET") {
    const session = await requirePermission(req, res, "uploads:content");
    if (!session) return;

    const usageRaw = req.query.usage;
    if (usageRaw !== undefined) {
      const id = Number(usageRaw);
      if (!Number.isFinite(id) || id < 1) {
        return res.status(400).json({ error: "Invalid id" });
      }
      const result = await findMediaUsage(pool, Math.floor(id));
      if (!result.enabled) {
        return res.status(200).json({
          enabled: false,
          note: MEDIA_LIBRARY_NOTE,
          usage: [],
        });
      }
      return res.status(200).json({
        enabled: true,
        url: result.url,
        usage: result.usage,
      });
    }

    const page = Number(req.query.page) || 1;
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const folder = typeof req.query.folder === "string" ? req.query.folder : "";
    const missingAlt =
      req.query.missing_alt === "1" ||
      req.query.missing_alt === "true" ||
      req.query.missingAlt === "1";

    const list = await listMediaAssets(pool, {
      page,
      q,
      folder: folder || undefined,
      missingAlt,
      includeCreatedBy: session.role === "super_admin",
    });

    if (!list.enabled) {
      return res.status(200).json({
        enabled: false,
        note: MEDIA_LIBRARY_NOTE,
        items: [],
        total: 0,
        page: list.page,
        pageSize: list.pageSize,
        missingAltCount: 0,
      });
    }

    return res.status(200).json({
      enabled: true,
      items: list.items,
      total: list.total,
      page: list.page,
      pageSize: list.pageSize,
      missingAltCount: list.missingAltCount,
    });
  }

  if (req.method === "PATCH") {
    const session = await requirePermission(req, res, "uploads:content");
    if (!session) return;

    const id = Number(req.body?.id);
    if (!Number.isFinite(id) || id < 1) {
      return res.status(400).json({ error: "Invalid id" });
    }
    const alt = sanitizeMediaText(req.body?.alt_text ?? "");
    const title = sanitizeMediaText(req.body?.title ?? "");
    if (alt === null || title === null) {
      return res.status(400).json({ error: "Invalid text" });
    }

    const result = await updateMediaAssetText(pool, Math.floor(id), alt, title);
    if (result === "missing_table") {
      return res.status(200).json({ enabled: false, note: MEDIA_LIBRARY_NOTE });
    }
    if (result === "not_found") {
      return res.status(404).json({ error: "Not found" });
    }

    await recordAudit(pool, {
      actor: session,
      action: "media.update",
      entityType: "media",
      entityId: Math.floor(id),
      summary: "Updated media alt/title",
      detail: { id: Math.floor(id) },
      req,
    });

    return res.status(200).json({ ok: true, id: Math.floor(id) });
  }

  if (req.method === "POST") {
    const session = await requirePermission(req, res, "uploads:branding");
    if (!session) return;

    const action = String(req.body?.action || "");
    if (action !== "import_existing") {
      return res.status(400).json({ error: "Invalid action" });
    }

    const result = await importExistingMedia(pool);
    if (!result.enabled) {
      return res.status(200).json({
        enabled: false,
        note: MEDIA_LIBRARY_NOTE,
        scanned: 0,
        inserted: 0,
        skipped: 0,
      });
    }

    await recordAudit(pool, {
      actor: session,
      action: "media.import",
      entityType: "media",
      entityId: null,
      summary: "Imported existing images",
      detail: {
        scanned: result.scanned,
        inserted: result.inserted,
        skipped: result.skipped,
      },
      req,
    });

    return res.status(200).json({
      enabled: true,
      scanned: result.scanned,
      inserted: result.inserted,
      skipped: result.skipped,
    });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
