/**
 * sharp-based image pipeline: exact-size normalization, export encoding,
 * subject/mask preparation for AI compositing, and the offline demo renderer.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { OUT_W, OUT_H, coverTransform } from './canvasSpec.js';
import { OUTPUT_DIR, config } from './config.js';

sharp.cache(false);

/** Upscale/crop any image to EXACTLY 2732 x 2050 (cover, Lanczos3, centre). */
export async function toExactCanvas(input, { position = 'centre' } = {}) {
  return sharp(input, { limitInputPixels: 268402689 })
    .rotate() // honour EXIF orientation
    .resize(OUT_W, OUT_H, { fit: 'cover', position, kernel: sharp.kernel.lanczos3, withoutEnlargement: false })
    .toColorspace('srgb')
    .png({ compressionLevel: 6 })
    .toBuffer();
}

export async function assertExact(buf) {
  const m = await sharp(buf).metadata();
  if (m.width !== OUT_W || m.height !== OUT_H) {
    throw new Error(`Pipeline produced ${m.width}x${m.height}, expected ${OUT_W}x${OUT_H}`);
  }
  return m;
}

/** Persist a generated asset and return its public URL. */
export async function saveOutput(buf, ext = 'png', prefix = 'gen') {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const id = `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
  const file = `${id}.${ext}`;
  await fs.writeFile(path.join(OUTPUT_DIR, file), buf);
  return { id, file, url: `/files/${file}` };
}

/** Delete generated files older than maxAgeMs. */
export async function cleanupOutputs(maxAgeMs = 24 * 3600 * 1000) {
  try {
    const now = Date.now();
    for (const f of await fs.readdir(OUTPUT_DIR)) {
      if (f.startsWith('.')) continue;
      const p = path.join(OUTPUT_DIR, f);
      const st = await fs.stat(p);
      if (now - st.mtimeMs > maxAgeMs) await fs.unlink(p);
    }
  } catch {
    /* ignore */
  }
}

/**
 * Encode the final print file. Always returns exactly 2732 x 2050, sRGB with an
 * embedded sRGB ICC profile and DPI metadata.
 *  - png: lossless, alpha flattened? (no — PNG keeps alpha unless flatten=true)
 *  - jpg: quality 100, 4:4:4 chroma (no colour bleed on fine edges), white matte
 */
export async function encodeExport(input, { format = 'png', flatten = false, background = '#ffffff' } = {}) {
  const meta = await sharp(input).metadata();
  let img = sharp(input, { limitInputPixels: 268402689 });
  const resized = meta.width !== OUT_W || meta.height !== OUT_H;
  if (resized) {
    img = img.resize(OUT_W, OUT_H, { fit: 'cover', kernel: sharp.kernel.lanczos3 });
  }
  img = img.toColorspace('srgb').withMetadata({ density: config.exportDpi }).withIccProfile('srgb');

  let buf;
  if (format === 'jpg' || format === 'jpeg') {
    buf = await img
      .flatten({ background })
      .jpeg({ quality: 100, chromaSubsampling: '4:4:4', mozjpeg: false, trellisQuantisation: false })
      .toBuffer();
  } else {
    if (flatten) img = img.flatten({ background });
    buf = await img.png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
  }
  const out = await assertExact(buf);
  return { buffer: buf, width: out.width, height: out.height, resizedFrom: resized ? [meta.width, meta.height] : null };
}

/**
 * Place a transparent cutout into a provider's working canvas, mirroring where
 * the user put it on the 2732x2050 production canvas.
 * placement = { x, y, width, height } — top-left + size in production px.
 * Returns:
 *   image        – opaque RGB working image (subject over fillColor)
 *   placedRGBA   – subject on transparent working canvas
 *   maskKeepAlpha– RGBA: opaque where subject is (OpenAI edits: transparent = regenerate)
 *   maskFillWhite– grayscale: white where AI should paint (Flux Fill convention)
 */
export async function prepareSubjectInputs(subjectBuf, placement, workW, workH, fillColor = '#808080') {
  const t = coverTransform(workW, workH);
  const tl = t.toWork(placement.x, placement.y);
  const w = Math.max(1, Math.round(placement.width / t.scale));
  const h = Math.max(1, Math.round(placement.height / t.scale));
  let left = Math.round(tl.x);
  let top = Math.round(tl.y);

  let sub = await sharp(subjectBuf).ensureAlpha().resize(w, h, { fit: 'fill' }).png().toBuffer();

  // Clip to the working canvas (sharp composites must lie inside the base).
  const cx0 = Math.max(0, -left), cy0 = Math.max(0, -top);
  const cx1 = Math.min(w, workW - left), cy1 = Math.min(h, workH - top);
  if (cx1 <= cx0 || cy1 <= cy0) throw new Error('Subject is placed completely outside the canvas.');
  if (cx0 || cy0 || cx1 < w || cy1 < h) {
    sub = await sharp(sub).extract({ left: cx0, top: cy0, width: cx1 - cx0, height: cy1 - cy0 }).png().toBuffer();
    left += cx0;
    top += cy0;
  }

  const blank = { create: { width: workW, height: workH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } };
  const placedRGBA = await sharp(blank).composite([{ input: sub, left, top }]).png().toBuffer();

  const image = await sharp({ create: { width: workW, height: workH, channels: 3, background: fillColor } })
    .composite([{ input: placedRGBA }])
    .removeAlpha()
    .png()
    .toBuffer();

  const alpha = await sharp(placedRGBA).extractChannel(3).threshold(24).toColourspace('b-w').raw().toBuffer();
  const rawOpts = { raw: { width: workW, height: workH, channels: 1 } };

  const maskKeepAlpha = await sharp({ create: { width: workW, height: workH, channels: 3, background: '#ffffff' } })
    .joinChannel(alpha, rawOpts)
    .png()
    .toBuffer();
  const maskFillWhite = await sharp(alpha, rawOpts).negate().toColourspace('b-w').png().toBuffer();

  return { image, placedRGBA, maskKeepAlpha, maskFillWhite };
}

/* ------------------------------------------------------------------------- */
/* Demo renderer — procedural, theme-coloured artwork so the whole pipeline   */
/* (generate → 2732x2050 → export) works with no API keys.                    */
/* ------------------------------------------------------------------------- */
function rng(seedStr) {
  let h = 2166136261;
  for (const c of seedStr) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function renderDemo({ theme, prompt = '', seed = '', mode = 'text' }) {
  const W = OUT_W, H = OUT_H;
  const r = rng(`${theme.id}|${prompt}|${seed}`);
  const [c0, c1, c2, c3, c4] = theme.swatches;
  const pick = () => theme.swatches[Math.floor(r() * theme.swatches.length)];

  const shapes = [];
  // Layered hills / bands (big flat shapes weave well)
  for (let i = 0; i < 4; i++) {
    const baseY = H * (0.55 + i * 0.1);
    let d = `M0 ${H} L0 ${baseY}`;
    const n = 6;
    for (let k = 0; k <= n; k++) {
      const x = (W / n) * k;
      const y = baseY - r() * H * 0.18;
      d += ` Q ${x - W / n / 2} ${y - H * 0.08 * r()} ${x} ${y}`;
    }
    d += ` L${W} ${H} Z`;
    shapes.push(`<path d="${d}" fill="${[c3, c0, c4, c1][i % 4]}" opacity="${0.55 + i * 0.12}"/>`);
  }
  // Motifs
  for (let i = 0; i < 26; i++) {
    const x = r() * W, y = r() * H * 0.6, s = 30 + r() * 90;
    if (i % 3 === 0) {
      const pts = Array.from({ length: 10 }, (_, k) => {
        const a = (Math.PI / 5) * k - Math.PI / 2;
        const rr = k % 2 ? s * 0.45 : s;
        return `${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`;
      }).join(' ');
      shapes.push(`<polygon points="${pts}" fill="${pick()}" opacity="0.8"/>`);
    } else {
      shapes.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(s * 0.5).toFixed(1)}" fill="${pick()}" opacity="0.35"/>`);
    }
  }

  const glow = mode === 'text' ? 0.35 : 0.6;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${c2}"/><stop offset="0.55" stop-color="${c1}"/><stop offset="1" stop-color="${c0}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.45" r="0.45">
      <stop offset="0" stop-color="${c2}" stop-opacity="${glow}"/><stop offset="1" stop-color="${c2}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${shapes.join('\n  ')}
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
