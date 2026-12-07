async function asJson(res) {
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = { error: text || res.statusText }; }
  if (!res.ok) {
    const err = new Error(body.error || `Request failed (${res.status})`);
    Object.assign(err, body, { status: res.status });
    throw err;
  }
  return body;
}

export const getHealth = () => fetch('/api/health').then(asJson);

/**
 * @param {object} p  { mode, prompt, themeId, styleId, elementIds, provider, seed, subjectBlob, placement }
 */
export function generate(p) {
  const fd = new FormData();
  for (const k of ['mode', 'prompt', 'themeId', 'styleId', 'provider', 'seed']) if (p[k] != null) fd.append(k, p[k]);
  fd.append('elementIds', JSON.stringify(p.elementIds || []));
  if (p.placement) fd.append('placement', JSON.stringify(p.placement));
  if (p.subjectBlob) fd.append('subject', p.subjectBlob, 'subject.png');
  return fetch('/api/generate', { method: 'POST', body: fd }).then(asJson);
}

export async function removeBgServer(blob) {
  const fd = new FormData();
  fd.append('image', blob, 'upload.png');
  const res = await fetch('/api/remove-bg', { method: 'POST', body: fd });
  if (!res.ok) return asJson(res); // throws, with .clientSide when applicable
  return res.blob();
}

/** Send the flattened canvas to the server for exact 2732x2050 sRGB encoding. */
export async function exportFile({ blob, format, filename, manifest, delivery = 'download' }) {
  const fd = new FormData();
  fd.append('image', blob, 'canvas.png');
  fd.append('format', format);
  fd.append('filename', filename || 'blanket');
  fd.append('delivery', delivery);
  if (manifest) fd.append('manifest', JSON.stringify(manifest));
  const res = await fetch('/api/export', { method: 'POST', body: fd });
  if (delivery === 'url') return asJson(res);
  if (!res.ok) return asJson(res);
  return {
    blob: await res.blob(),
    width: Number(res.headers.get('X-Image-Width')),
    height: Number(res.headers.get('X-Image-Height')),
  };
}
