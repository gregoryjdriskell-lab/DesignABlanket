export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load image`));
    img.src = src;
  });
}

export const canvasToBlob = (canvas, type = 'image/png', q) =>
  new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Canvas export failed'))), type, q));

/** Downscale a File/Blob so its long edge ≤ maxEdge. Returns a PNG blob. */
export async function downscaleBlob(blob, maxEdge = 3000) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    const s = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
    if (s === 1 && blob.type === 'image/png') return blob;
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return canvasToBlob(c, 'image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Crop a transparent image to the bounding box of its visible pixels. */
export function autoCropAlpha(img, threshold = 8, pad = 4) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > threshold) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return c;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
  x1 = Math.min(width - 1, x1 + pad); y1 = Math.min(height - 1, y1 + pad);
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/**
 * Edge-blend a cutout: feather (soft alpha edge) and bottom fade so a
 * waist-up portrait dissolves into the blanket rather than ending in a hard line.
 */
export function blendCutout(source, { feather = 0, bottomFade = 0 } = {}) {
  const w = source.width, h = source.height;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const ctx = out.getContext('2d');
  ctx.drawImage(source, 0, 0);

  if (feather > 0) {
    const px = Math.max(1, (feather / 100) * Math.max(w, h) * 0.03);
    const mask = document.createElement('canvas');
    mask.width = w; mask.height = h;
    const m = mask.getContext('2d');
    m.filter = `blur(${px}px)`;
    m.drawImage(source, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (bottomFade > 0) {
    const fh = h * (bottomFade / 100);
    const g = ctx.createLinearGradient(0, h - fh, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = g;
    ctx.fillRect(0, h - fh, w, fh);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h - fh);
    ctx.globalCompositeOperation = 'source-over';
  }
  return out;
}
