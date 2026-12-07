// Re-export the shared spec so the server and the UI can never disagree.
export { CANVAS_SPEC } from '../../client/src/data/designPresets.js';
import { CANVAS_SPEC } from '../../client/src/data/designPresets.js';

export const OUT_W = CANVAS_SPEC.width; // 2732
export const OUT_H = CANVAS_SPEC.height; // 2050

/**
 * When a provider renders at a different size (e.g. 1536x1024) and we later
 * "cover"-crop it to 2732x2050, this maps a rectangle in production-canvas
 * pixels into the provider's working pixels (and back), so a subject placed
 * by the user lands in the same spot in the AI image.
 */
export function coverTransform(workW, workH, outW = OUT_W, outH = OUT_H) {
  const s = Math.max(outW / workW, outH / workH);
  const offX = (workW * s - outW) / 2;
  const offY = (workH * s - outH) / 2;
  return {
    scale: s,
    toWork: (x, y) => ({ x: (x + offX) / s, y: (y + offY) / s }),
    toOut: (x, y) => ({ x: x * s - offX, y: y * s - offY }),
  };
}
