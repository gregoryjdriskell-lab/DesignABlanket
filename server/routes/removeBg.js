import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { config } from '../lib/config.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 30 * 1024 * 1024 } });
const router = Router();

/**
 * POST /api/remove-bg  (multipart: image)
 * Uses remove.bg when REMOVE_BG_API_KEY is set. Otherwise responds 501 with
 * { clientSide: true } and the studio falls back to in-browser @imgly removal.
 * → image/png (transparent, trimmed to the subject's bounding box)
 */
router.post('/', upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image uploaded (field "image").' });
  if (!config.removeBgKey) {
    return res.status(501).json({ error: 'Server background removal not configured.', clientSide: true });
  }
  try {
    // Normalise orientation + cap size to keep API costs/latency sane.
    const input = await sharp(req.file.buffer).rotate().resize(4000, 4000, { fit: 'inside', withoutEnlargement: true }).png().toBuffer();
    const fd = new FormData();
    fd.append('image_file', new Blob([input], { type: 'image/png' }), 'upload.png');
    fd.append('size', 'auto');
    fd.append('format', 'png');
    const r = await fetch('https://api.remove.bg/v1.0/removebg', {
      method: 'POST',
      headers: { 'X-Api-Key': config.removeBgKey },
      body: fd,
    });
    if (!r.ok) {
      const t = await r.text();
      return res.status(502).json({ error: `remove.bg ${r.status}: ${t.slice(0, 300)}`, clientSide: true });
    }
    const cut = Buffer.from(await r.arrayBuffer());
    const trimmed = await sharp(cut).trim({ threshold: 1 }).png().toBuffer().catch(() => cut);
    res.set('Content-Type', 'image/png').set('X-Removal-Engine', 'remove.bg').send(trimmed);
  } catch (err) {
    console.error('[remove-bg]', err);
    res.status(500).json({ error: err.message, clientSide: true });
  }
});

export default router;
