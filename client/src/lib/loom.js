/**
 * Woven Loom Preview — a jacquard simulation for on-screen preview only.
 *
 * 1. Downsample the design to a yarn grid (one cell = one visible thread crossing).
 * 2. Quantise to a limited yarn palette (k-means), as a jacquard mill would.
 * 3. Re-render each cell as an over/under 2/2 twill crossing with rounded-thread
 *    shading and small gaps, so fine detail loss and colour merging become visible.
 *
 * The result is drawn on a non-exported UI layer; the raw export stays clean.
 */

const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

function kmeans(data, n, k, iters = 10) {
  // Sample pixels
  const sampleCount = Math.min(n, 16000);
  const step = n / sampleCount;
  const samples = new Float32Array(sampleCount * 3);
  for (let i = 0; i < sampleCount; i++) {
    const p = Math.floor(i * step) * 4;
    samples[i * 3] = data[p];
    samples[i * 3 + 1] = data[p + 1];
    samples[i * 3 + 2] = data[p + 2];
  }
  // Init: luminance quantiles (deterministic, spreads dark→light)
  const order = Array.from({ length: sampleCount }, (_, i) => i).sort(
    (a, b) => lum(samples[a * 3], samples[a * 3 + 1], samples[a * 3 + 2]) - lum(samples[b * 3], samples[b * 3 + 1], samples[b * 3 + 2])
  );
  const cents = [];
  for (let j = 0; j < k; j++) {
    const s = order[Math.min(sampleCount - 1, Math.floor(((j + 0.5) / k) * sampleCount))];
    cents.push([samples[s * 3], samples[s * 3 + 1], samples[s * 3 + 2]]);
  }
  const assign = new Uint8Array(sampleCount);
  for (let it = 0; it < iters; it++) {
    const sums = cents.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < sampleCount; i++) {
      const r = samples[i * 3], g = samples[i * 3 + 1], b = samples[i * 3 + 2];
      let best = 0, bd = Infinity;
      for (let j = 0; j < k; j++) {
        const c = cents[j];
        const d = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2;
        if (d < bd) { bd = d; best = j; }
      }
      assign[i] = best;
      const s = sums[best];
      s[0] += r; s[1] += g; s[2] += b; s[3]++;
    }
    for (let j = 0; j < k; j++) if (sums[j][3]) cents[j] = [sums[j][0] / sums[j][3], sums[j][1] / sums[j][3], sums[j][2] / sums[j][3]];
  }
  return cents;
}

/**
 * @param {HTMLCanvasElement} src  flattened design (production resolution)
 * @param {{cellPx?:number, yarnColors?:number}} opts
 * @returns {{canvas:HTMLCanvasElement, palette:{hex:string, share:number}[]}}
 */
export function simulateWeave(src, { cellPx = 5, yarnColors = 10 } = {}) {
  const W = src.width, H = src.height;
  const cell = Math.max(2, Math.round(cellPx));
  const gw = Math.ceil(W / cell), gh = Math.ceil(H / cell);

  // 1. downsample to yarn grid
  const small = document.createElement('canvas');
  small.width = gw; small.height = gh;
  const sctx = small.getContext('2d', { willReadFrequently: true });
  sctx.imageSmoothingEnabled = true;
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(src, 0, 0, gw, gh);
  const grid = sctx.getImageData(0, 0, gw, gh).data;

  // 2. quantise to yarn palette
  const cents = kmeans(grid, gw * gh, yarnColors);
  const idx = new Uint8Array(gw * gh);
  const counts = new Uint32Array(yarnColors);
  for (let i = 0; i < gw * gh; i++) {
    const r = grid[i * 4], g = grid[i * 4 + 1], b = grid[i * 4 + 2];
    let best = 0, bd = Infinity;
    for (let j = 0; j < yarnColors; j++) {
      const c = cents[j];
      const d = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2;
      if (d < bd) { bd = d; best = j; }
    }
    idx[i] = best;
    counts[best]++;
  }

  // 3. shading tables for warp-float and weft-float cells
  const warpShade = new Float32Array(cell * cell);
  const weftShade = new Float32Array(cell * cell);
  for (let ly = 0; ly < cell; ly++) {
    for (let lx = 0; lx < cell; lx++) {
      const tx = Math.sin(Math.PI * ((lx + 0.5) / cell));
      const ty = Math.sin(Math.PI * ((ly + 0.5) / cell));
      const gap = cell >= 4 && (lx === 0 || ly === 0) ? 0.82 : 1;
      warpShade[ly * cell + lx] = (0.74 + 0.34 * tx) * (0.96 + 0.06 * ty) * gap;
      weftShade[ly * cell + lx] = (0.74 + 0.34 * ty) * (0.96 + 0.06 * tx) * gap;
    }
  }

  const out = document.createElement('canvas');
  out.width = W; out.height = H;
  const octx = out.getContext('2d');
  const img = octx.createImageData(W, H);
  const d = img.data;
  const flat = cents.map((c) => [c[0], c[1], c[2]]);

  for (let y = 0; y < H; y++) {
    const gy = (y / cell) | 0, ly = y - gy * cell;
    for (let x = 0; x < W; x++) {
      const gx = (x / cell) | 0, lx = x - gx * cell;
      const c = flat[idx[gy * gw + gx]];
      const warp = ((gx - gy) & 3) < 2; // 2/2 twill
      // tiny deterministic yarn irregularity
      const n = 1 + ((((gx * 73856093) ^ (gy * 19349663)) & 15) - 7.5) * 0.004;
      const s = (warp ? warpShade : weftShade)[ly * cell + lx] * n;
      const p = (y * W + x) * 4;
      d[p] = Math.min(255, c[0] * s);
      d[p + 1] = Math.min(255, c[1] * s);
      d[p + 2] = Math.min(255, c[2] * s);
      d[p + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);

  const total = gw * gh;
  const palette = flat
    .map((c, j) => ({ hex: hex(c), share: counts[j] / total }))
    .filter((p) => p.share > 0)
    .sort((a, b) => b.share - a.share);
  return { canvas: out, palette };
}
