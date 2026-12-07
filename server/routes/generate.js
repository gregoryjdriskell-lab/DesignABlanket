import { Router } from 'express';
import multer from 'multer';
import { buildPrompt } from '../lib/promptEngine.js';
import { resolveProvider } from '../lib/providers.js';
import { toExactCanvas, assertExact, saveOutput } from '../lib/imaging.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 30 * 1024 * 1024 } });
const router = Router();

const parseJson = (v, fallback) => {
  if (v == null || v === '') return fallback;
  if (typeof v !== 'string') return v;
  try { return JSON.parse(v); } catch { return fallback; }
};

/**
 * POST /api/generate   (multipart/form-data or JSON)
 *   mode        text | background | composite
 *   prompt      user prompt
 *   themeId, styleId, elementIds (JSON array)
 *   provider    optional: openai | fal | replicate | demo
 *   seed        optional string for demo variation
 *   subject     (file, composite mode) transparent PNG cutout
 *   placement   (JSON, composite mode) { x, y, width, height } in 2732x2050 px
 * → { id, url, width: 2732, height: 2050, provider, prompt, negative }
 */
router.post('/', upload.single('subject'), async (req, res) => {
  const t0 = Date.now();
  try {
    const b = req.body || {};
    const mode = ['text', 'background', 'composite'].includes(b.mode) ? b.mode : 'text';
    const elementIds = parseJson(b.elementIds, []);
    const placement = parseJson(b.placement, null);
    const subject = req.file?.buffer || null;

    if (mode === 'composite' && (!subject || !placement)) {
      return res.status(400).json({ error: 'Composite mode needs a subject cutout and its placement.' });
    }

    const built = buildPrompt({
      prompt: b.prompt, themeId: b.themeId, styleId: b.styleId, elementIds, mode, hasSubject: !!subject,
    });
    const provider = resolveProvider(b.provider);
    const args = {
      prompt: built.prompt,
      negative: built.negative,
      theme: built.theme,
      seed: b.seed || String(Date.now()),
      subject,
      placement,
      fillColor: built.theme.swatches[2] || '#888888',
    };

    const raw = mode === 'composite' ? await provider.composite(args) : await provider.generate(args);
    const exact = await toExactCanvas(raw);
    await assertExact(exact);
    const saved = await saveOutput(exact, 'png', mode);

    res.json({
      id: saved.id,
      url: saved.url,
      width: 2732,
      height: 2050,
      mode,
      provider: provider.id,
      demo: provider.id === 'demo',
      prompt: built.prompt,
      negative: built.negative,
      themeId: built.theme.id,
      ms: Date.now() - t0,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[generate]', err);
    res.status(502).json({ error: err.message || 'Generation failed' });
  }
});

/** POST /api/generate/preview-prompt → shows the enriched prompt without generating. */
router.post('/preview-prompt', (req, res) => {
  const b = req.body || {};
  const built = buildPrompt({ ...b, elementIds: parseJson(b.elementIds, []) });
  res.json({ prompt: built.prompt, negative: built.negative });
});

export default router;
