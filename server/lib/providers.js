/**
 * Image-generation providers. Each provider exposes:
 *   generate({ prompt, negative })                → Buffer (any size)
 *   composite({ prompt, negative, subject, placement, fillColor }) → Buffer (any size)
 * The route then normalises the result to exactly 2732 x 2050 with sharp.
 */
import sharp from 'sharp';
import { config } from './config.js';
import { prepareSubjectInputs, renderDemo } from './imaging.js';

const dataUri = (buf, mime = 'image/png') => `data:${mime};base64,${buf.toString('base64')}`;

async function fetchJson(url, opts, label) {
  const res = await fetch(url, opts);
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = { raw: text }; }
  if (!res.ok) {
    const msg = body?.error?.message || body?.detail || body?.raw || res.statusText;
    throw new Error(`${label} ${res.status}: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`.slice(0, 600));
  }
  return body;
}
async function fetchBuffer(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed ${res.status} for generated image`);
  return Buffer.from(await res.arrayBuffer());
}

/* ------------------------------- OpenAI --------------------------------- */
const openai = {
  id: 'openai',
  label: 'OpenAI gpt-image-1',
  available: () => !!config.openai.key,
  workSize: { w: 1536, h: 1024 },
  async generate({ prompt }) {
    const body = await fetchJson(
      'https://api.openai.com/v1/images/generations',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.openai.key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: config.openai.model, prompt, size: '1536x1024', quality: config.openai.quality, n: 1 }),
      },
      'OpenAI'
    );
    return Buffer.from(body.data[0].b64_json, 'base64');
  },
  async composite({ prompt, subject, placement, fillColor }) {
    const { w, h } = this.workSize;
    const { image, maskKeepAlpha } = await prepareSubjectInputs(subject, placement, w, h, fillColor);
    const fd = new FormData();
    fd.append('model', config.openai.model);
    fd.append('prompt', prompt);
    fd.append('size', `${w}x${h}`);
    fd.append('quality', config.openai.quality);
    fd.append('input_fidelity', 'high');
    fd.append('image', new Blob([image], { type: 'image/png' }), 'subject.png');
    fd.append('mask', new Blob([maskKeepAlpha], { type: 'image/png' }), 'mask.png');
    const body = await fetchJson(
      'https://api.openai.com/v1/images/edits',
      { method: 'POST', headers: { Authorization: `Bearer ${config.openai.key}` }, body: fd },
      'OpenAI'
    );
    return Buffer.from(body.data[0].b64_json, 'base64');
  },
};

/* -------------------------------- Fal.ai -------------------------------- */
const fal = {
  id: 'fal',
  label: 'Fal.ai Flux',
  available: () => !!config.fal.key,
  workSize: { w: 1440, h: 1080 }, // native 4:3
  async generate({ prompt }) {
    const body = await fetchJson(
      `https://fal.run/${config.fal.model}`,
      {
        method: 'POST',
        headers: { Authorization: `Key ${config.fal.key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          image_size: { width: this.workSize.w, height: this.workSize.h },
          num_images: 1,
          output_format: 'png',
          safety_tolerance: '2',
        }),
      },
      'Fal'
    );
    return fetchBuffer(body.images[0].url);
  },
  async composite({ prompt, subject, placement, fillColor }) {
    const { w, h } = this.workSize;
    const { image, maskFillWhite } = await prepareSubjectInputs(subject, placement, w, h, fillColor);
    const body = await fetchJson(
      'https://fal.run/fal-ai/flux-pro/v1/fill',
      {
        method: 'POST',
        headers: { Authorization: `Key ${config.fal.key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, image_url: dataUri(image), mask_url: dataUri(maskFillWhite), output_format: 'png' }),
      },
      'Fal'
    );
    return fetchBuffer(body.images[0].url);
  },
};

/* ------------------------------- Replicate ------------------------------ */
async function replicateRun(model, input) {
  let pred = await fetchJson(
    `https://api.replicate.com/v1/models/${model}/predictions`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.replicate.token}`,
        'Content-Type': 'application/json',
        Prefer: 'wait=60',
      },
      body: JSON.stringify({ input }),
    },
    'Replicate'
  );
  const started = Date.now();
  while (!['succeeded', 'failed', 'canceled'].includes(pred.status)) {
    if (Date.now() - started > 180000) throw new Error('Replicate timed out');
    await new Promise((r) => setTimeout(r, 1500));
    pred = await fetchJson(pred.urls.get, { headers: { Authorization: `Bearer ${config.replicate.token}` } }, 'Replicate');
  }
  if (pred.status !== 'succeeded') throw new Error(`Replicate ${pred.status}: ${pred.error || ''}`);
  const out = Array.isArray(pred.output) ? pred.output[0] : pred.output;
  return fetchBuffer(out);
}
const replicate = {
  id: 'replicate',
  label: 'Replicate Flux',
  available: () => !!config.replicate.token,
  workSize: { w: 1440, h: 1080 },
  generate({ prompt }) {
    return replicateRun('black-forest-labs/flux-1.1-pro', {
      prompt, aspect_ratio: '4:3', output_format: 'png', safety_tolerance: 2, prompt_upsampling: false,
    });
  },
  async composite({ prompt, subject, placement, fillColor }) {
    const { w, h } = this.workSize;
    const { image, maskFillWhite } = await prepareSubjectInputs(subject, placement, w, h, fillColor);
    return replicateRun('black-forest-labs/flux-fill-pro', {
      prompt, image: dataUri(image), mask: dataUri(maskFillWhite), output_format: 'png',
    });
  },
};

/* --------------------------------- Demo --------------------------------- */
const demo = {
  id: 'demo',
  label: 'Demo (no API key)',
  available: () => true,
  workSize: { w: 2732, h: 2050 },
  generate({ theme, prompt, seed }) {
    return renderDemo({ theme, prompt, seed, mode: 'text' });
  },
  // In demo mode the background is procedural; the client keeps the real
  // cutout layered on top, so the result is still a usable composite.
  async composite({ theme, prompt, seed, subject, placement }) {
    const bg = await renderDemo({ theme, prompt, seed, mode: 'composite' });
    // Soft "contact shadow" under the subject so it reads as integrated.
    const sw = Math.round(placement.width * 0.8), sh = Math.round(placement.height * 0.08);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2050">
      <defs><radialGradient id="s"><stop offset="0" stop-color="#000" stop-opacity="0.35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>
      <ellipse cx="${placement.x + placement.width / 2}" cy="${placement.y + placement.height - sh / 3}" rx="${sw / 2}" ry="${sh}" fill="url(#s)"/></svg>`;
    return sharp(bg).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
  },
};

export const PROVIDERS = { openai, fal, replicate, demo };

export function resolveProvider(requested) {
  const want = (requested || config.preferredProvider || '').toLowerCase();
  if (want && PROVIDERS[want]?.available()) return PROVIDERS[want];
  return [openai, fal, replicate].find((p) => p.available()) || demo;
}

export function providerStatus() {
  return Object.values(PROVIDERS).map((p) => ({ id: p.id, label: p.label, available: p.available() }));
}
