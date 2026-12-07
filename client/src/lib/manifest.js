/**
 * Design manifest — the complete, serialisable design state. This is the
 * contract for embedding (iframe postMessage) and Customily/webhook hand-off.
 */
import { CANVAS_SPEC, DESIGN_ELEMENTS } from '../data/designPresets.js';

export const MANIFEST_VERSION = '1.0';

export function buildManifest(s) {
  return {
    version: MANIFEST_VERSION,
    canvasWidth: CANVAS_SPEC.width,
    canvasHeight: CANVAS_SPEC.height,
    baseCanvas: { width: CANVAS_SPEC.baseWidth, height: CANVAS_SPEC.baseHeight, scale: CANVAS_SPEC.scale },
    colorSpace: 'sRGB',
    mode: s.mode,
    themeId: s.themeId,
    styleId: s.styleId,
    prompt: s.prompt,
    backgroundLayer: s.background
      ? { url: s.background.url, provider: s.background.provider, mode: s.background.mode, enrichedPrompt: s.background.prompt }
      : { url: null, fill: s.themeBaseColor },
    subjectLayer: s.subject
      ? {
          sourceName: s.subject.name,
          cutoutEngine: s.subject.engine,
          x: Math.round(s.subject.x),
          y: Math.round(s.subject.y),
          width: Math.round(s.subject.width),
          height: Math.round(s.subject.height),
          rotation: Math.round(s.subject.rotation * 10) / 10,
          flipX: s.subject.flipX,
          feather: s.subject.feather,
          bottomFade: s.subject.bottomFade,
          visible: s.subject.visible,
        }
      : null,
    overlayLayers: s.overlays.map((o) => {
      const el = DESIGN_ELEMENTS.find((e) => e.id === o.id);
      return { id: o.id, asset: el?.asset, zIndex: el?.zIndex, opacity: o.opacity };
    }),
    customText: s.texts.map(({ id, text, fontId, fontSize, color, stroke, x, y, rotation, align, letterSpacing }) => ({
      id, text, fontId, fontSize: Math.round(fontSize), color, stroke, x: Math.round(x), y: Math.round(y), rotation, align, letterSpacing,
    })),
    production: { blanketSizeIn: s.blanketSize, safeZoneIn: s.safeZoneIn },
    exportedAssetUrl: s.exportedAssetUrl || null,
    updatedAt: new Date().toISOString(),
  };
}
