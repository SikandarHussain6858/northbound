import { Router } from 'express';
import crypto from 'node:crypto';
import type { AppDatabase } from '../db.js';
import { createRequireAdminAuth } from '../middleware/auth.js';

const ALLOWED_MEDIA_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf'
]);
const MAX_MEDIA_BYTES = 3 * 1024 * 1024;

export function createPublicMediaRouter(db: AppDatabase): Router {
  const router = Router();

  router.get('/:id', async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      if (!id || id.length > 100) {
        res.status(400).json({ error: 'Invalid media ID.' });
        return;
      }

      const row = await db.get<{ filename: string; mime_type: string; data: Uint8Array | ArrayBuffer }>(
        "SELECT filename, mime_type, data FROM media_files WHERE id = ? AND bucket = 'media'",
        id
      );

      if (!row || !row.data) {
        res.status(404).json({ error: 'Media file not found.' });
        return;
      }

      const buffer =
        row.data instanceof ArrayBuffer ? Buffer.from(row.data) : Buffer.from(row.data);

      res.setHeader('Content-Type', row.mime_type);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      if (row.mime_type === 'application/pdf') {
        const isDownload = req.query.download === '1' || req.query.download === 'true';
        const safeFilename = (row.filename || 'document.pdf').replace(/["\r\n\\]/g, '_');
        res.setHeader(
          'Content-Disposition',
          `${isDownload ? 'attachment' : 'inline'}; filename="${safeFilename}"`
        );
      }
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createAdminMediaRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(createRequireAdminAuth(db));

  router.post('/', async (req, res, next) => {
    try {
      const body = req.body ?? {};
      const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl.trim() : '';
      let mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
      let base64Payload = typeof body.fileBase64 === 'string' ? body.fileBase64.trim() : '';

      if (dataUrl) {
        const match = /^data:([^;]+);base64,(.+)$/i.exec(dataUrl);
        if (!match) {
          res.status(400).json({ error: 'Invalid media data URL.' });
          return;
        }
        mimeType = match[1].toLowerCase();
        base64Payload = match[2];
      }

      if (!ALLOWED_MEDIA_MIMES.has(mimeType)) {
        res.status(400).json({ error: 'Invalid file type. Allowed: JPG, PNG, WEBP, GIF, or PDF.' });
        return;
      }

      if (!base64Payload) {
        res.status(400).json({ error: 'File content is required.' });
        return;
      }

      const buffer = Buffer.from(base64Payload, 'base64');
      if (buffer.length === 0 || buffer.length > MAX_MEDIA_BYTES) {
        res.status(400).json({ error: 'File must be between 1 byte and 3 MB.' });
        return;
      }

      if (mimeType === 'application/pdf' && buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
        res.status(400).json({ error: 'Uploaded file is not a valid PDF document.' });
        return;
      }

      const id = `med_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      const defaultExt = mimeType === 'application/pdf' ? 'pdf' : 'jpg';
      const rawName =
        typeof body.filename === 'string' && body.filename.trim()
          ? body.filename.trim()
          : `${id}.${defaultExt}`;
      const safeFilename = rawName.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120);
      const now = new Date().toISOString();

      await db.run(
        `
        INSERT INTO media_files (id, bucket, filename, mime_type, data, size_bytes, created_at)
        VALUES (?, 'media', ?, ?, ?, ?, ?)
      `,
        id,
        safeFilename,
        mimeType,
        buffer,
        buffer.length,
        now
      );

      res.status(201).json({
        id,
        url: `/api/media/${id}`,
        filename: safeFilename,
        mimeType,
        sizeBytes: buffer.length
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
