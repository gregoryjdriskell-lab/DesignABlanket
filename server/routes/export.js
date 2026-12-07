import { Router } from 'express';
import multer from 'multer';
import { encodeExport, saveOutput } from '../lib/imaging.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 80 * 1024 * 1024 } });
const router = Router();

/**
 * POST /api/export  (multipart)
 *   image     the flattened canvas render (PNG). Re-encoded to EXACTLY 2732x2050 sRGB.
 *   format    png | jpg
 *   manifest  optional JSON design manifest (stored alongside when delivery=url)
 *   delivery  download (default) | url  — `url` stores the file and returns
 *             { exportedAssetUrl, manifestUrl } for Customily / webhook pipelines.
 */
router.post('/', upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image uploaded (field "image").' });
  try {
    const format = (req.body.format || 'png').toLowerCase() === 'jpg' ? 'jpg' : 'png';
    const out = await encodeExport(req.file.buffer, { format, flatten: req.body.flatten === 'true' });
    const name = (req.body.filename || 'blanket').replace(/[^a-z0-9_-]+/gi, '-').slice(0, 60);
    const filename = `${name}_2732x2050.${format}`;

    if (out.resizedFrom) console.warn(`[export] input was ${out.resizedFrom.join('x')} — normalised to 2732x2050`);

    if (req.body.delivery === 'url') {
      const saved = await saveOutput(out.buffer, format, 'export');
      let manifest = null;
      try { manifest = req.body.manifest ? JSON.parse(req.body.manifest) : null; } catch { /* ignore */ }
      let manifestUrl = null;
      if (manifest) {
        manifest.exportedAssetUrl = saved.url;
        const m = await saveOutput(Buffer.from(JSON.stringify(manifest, null, 2)), 'json', `${saved.id}_manifest`);
        manifestUrl = m.url;
      }
      return res.json({ exportedAssetUrl: saved.url, manifestUrl, width: out.width, height: out.height, format, bytes: out.buffer.length });
    }

    res
      .set('Content-Type', format === 'jpg' ? 'image/jpeg' : 'image/png')
      .set('Content-Disposition', `attachment; filename="${filename}"`)
      .set('X-Image-Width', String(out.width))
      .set('X-Image-Height', String(out.height))
      .set('Access-Control-Expose-Headers', 'X-Image-Width, X-Image-Height, Content-Disposition')
      .send(out.buffer);
  } catch (err) {
    console.error('[export]', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
