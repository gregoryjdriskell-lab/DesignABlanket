import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Stage, Layer, Rect, Image as KImage, Text as KText, Transformer, Line, Group, Label, Tag } from 'react-konva';
import useImage from 'use-image';
import { CANVAS_SPEC, DESIGN_ELEMENTS, findFont } from '../data/designPresets.js';
import { buildOverlaySvg, svgToDataUrl } from '../lib/overlayAssets.js';
import { simulateWeave } from '../lib/loom.js';

const W = CANVAS_SPEC.width;
const H = CANVAS_SPEC.height;

function OverlayImage({ el, theme, opacity, center, inset }) {
  const url = useMemo(() => {
    const svg = buildOverlaySvg(el.asset, theme, { center, inset });
    return svg ? svgToDataUrl(svg) : null;
  }, [el.asset, theme, center?.x, center?.y, inset]);
  const [img] = useImage(url || '');
  if (!img) return null;
  return <KImage image={img} width={W} height={H} opacity={opacity} listening={false} />;
}

function TextNode({ t, onSelect, onChange, fontsTick }) {
  const ref = useRef(null);
  const font = findFont(t.fontId);
  useLayoutEffect(() => {
    const n = ref.current;
    if (!n) return;
    n.offsetX(n.width() / 2);
    n.offsetY(n.height() / 2);
    n.getLayer()?.batchDraw();
  }, [t.text, t.fontId, t.fontSize, t.letterSpacing, fontsTick]);
  return (
    <KText
      ref={ref}
      id={t.id}
      name="selectable"
      text={t.text}
      x={t.x}
      y={t.y}
      rotation={t.rotation || 0}
      fontFamily={font.css}
      fontStyle={String(font.weight >= 600 ? 'bold' : 'normal')}
      fontSize={t.fontSize}
      letterSpacing={t.letterSpacing || 0}
      align="center"
      fill={t.color}
      stroke={t.stroke ? t.strokeColor : undefined}
      strokeWidth={t.stroke ? Math.max(2, t.fontSize * 0.045) : 0}
      fillAfterStrokeEnabled
      draggable
      onMouseDown={() => onSelect(t.id)}
      onTap={() => onSelect(t.id)}
      onDragEnd={(e) => onChange(t.id, { x: e.target.x(), y: e.target.y() })}
      onTransformEnd={(e) => {
        const n = e.target;
        const k = Math.abs(n.scaleY());
        n.scaleX(1);
        n.scaleY(1);
        onChange(t.id, { x: n.x(), y: n.y(), rotation: n.rotation(), fontSize: Math.max(12, t.fontSize * k) });
      }}
    />
  );
}

function Guides({ blanketSize, safeZoneIn, scale }) {
  const ppi = W / blanketSize.w;
  const fringe = 0.75 * ppi;
  const safe = safeZoneIn * ppi;
  const lw = 2 / scale; // ~2 screen px regardless of zoom
  const label = (txt, x, y, color) => (
    <Label x={x} y={y} listening={false}>
      <Tag fill="rgba(255,255,255,0.88)" cornerRadius={4 / scale} />
      <KText text={txt} padding={4 / scale} fontSize={12 / scale} fontFamily="Inter, sans-serif" fontStyle="bold" fill={color} />
    </Label>
  );
  return (
    <Group listening={false}>
      {/* fringe / trim zone */}
      <Rect
        x={0} y={0} width={W} height={H}
        stroke="rgba(220,38,38,0.35)" strokeWidth={fringe * 2} listening={false}
      />
      <Rect x={fringe} y={fringe} width={W - fringe * 2} height={H - fringe * 2} stroke="#dc2626" strokeWidth={lw} dash={[10 / scale, 6 / scale]} />
      {/* safe zone */}
      <Rect x={safe} y={safe} width={W - safe * 2} height={H - safe * 2} stroke="#16a34a" strokeWidth={lw * 1.25} dash={[18 / scale, 8 / scale]} />
      {/* centre marks */}
      <Line points={[W / 2, H / 2 - 40, W / 2, H / 2 + 40]} stroke="rgba(255,255,255,0.8)" strokeWidth={lw} />
      <Line points={[W / 2 - 40, H / 2, W / 2 + 40, H / 2]} stroke="rgba(255,255,255,0.8)" strokeWidth={lw} />
      {label(`FRINGE / TRIM 0.75″`, fringe + 8, H - fringe - 30 / scale, '#dc2626')}
      {label(`SAFE ZONE ${safeZoneIn}″ — keep faces & text inside`, safe + 10 / scale, safe + 10 / scale, '#15803d')}
    </Group>
  );
}

/**
 * The design surface. Everything is laid out in production pixels (2732x2050);
 * the Stage is scaled to fit the viewport. The "design" layer is what exports;
 * the "ui" layer (loom simulation, guides, handles) never does.
 */
const StudioCanvas = forwardRef(function StudioCanvas(props, ref) {
  const {
    theme, background, subject, subjectCanvas, overlays, texts, selectedId, onSelect,
    onSubjectChange, onTextChange, showGuides, blanketSize, safeZoneIn, loom, onLoomResult, designKey,
  } = props;

  const wrapRef = useRef(null);
  const stageRef = useRef(null);
  const designRef = useRef(null);
  const trRef = useRef(null);
  const subjectRef = useRef(null);
  const [scale, setScale] = useState(0.3);
  const [fontsTick, setFontsTick] = useState(0);
  const [loomCanvas, setLoomCanvas] = useState(null);
  const [loomBusy, setLoomBusy] = useState(false);

  const [bgImg] = useImage(background?.url || '', 'anonymous');

  // Zoom-to-fit
  useEffect(() => {
    const el = wrapRef.current;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      setScale(Math.max(0.05, Math.min((width - 24) / W, (height - 24) / H)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Re-measure text when web fonts arrive
  useEffect(() => {
    document.fonts?.ready.then(() => setFontsTick((n) => n + 1));
  }, []);

  // Attach transformer to the selected node
  useEffect(() => {
    const tr = trRef.current;
    if (!tr) return;
    const node = selectedId ? stageRef.current?.findOne('#' + selectedId) : null;
    tr.nodes(node ? [node] : []);
    tr.getLayer()?.batchDraw();
  }, [selectedId, subject, texts, subjectCanvas]);

  const elements = useMemo(
    () => overlays.map((o) => ({ ...o, el: DESIGN_ELEMENTS.find((e) => e.id === o.id) })).filter((o) => o.el),
    [overlays]
  );
  const back = elements.filter((o) => o.el.zIndex === 'back');
  const front = elements.filter((o) => o.el.zIndex !== 'back');
  const center = subject ? { x: Math.round(subject.x), y: Math.round(subject.y) } : null;
  const borderInset = Math.round((W / blanketSize.w) * Math.max(0.9, safeZoneIn * 0.6));

  /** Flatten the design layer to an exact 2732x2050 canvas. */
  const renderDesign = () => {
    const layer = designRef.current;
    const tr = trRef.current;
    const prevNodes = tr?.nodes() || [];
    tr?.nodes([]);
    const c = layer.toCanvas({ x: 0, y: 0, width: W * scale, height: H * scale, pixelRatio: 1 / scale });
    tr?.nodes(prevNodes);
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(c, 0, 0, W, H);
    return out;
  };

  /** Subject alone on a transparent 2732x2050 canvas — exact placement for AI compositing. */
  const renderSubjectOnly = () => {
    if (!subject || !subjectCanvas) return null;
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    ctx.translate(subject.x, subject.y);
    ctx.rotate((subject.rotation * Math.PI) / 180);
    ctx.scale(subject.flipX ? -1 : 1, 1);
    ctx.drawImage(subjectCanvas, -subject.width / 2, -subject.height / 2, subject.width, subject.height);
    return out;
  };

  useImperativeHandle(ref, () => ({ renderDesign, renderSubjectOnly }));

  // Loom simulation — recompute (debounced) when the design changes.
  useEffect(() => {
    if (!loom.enabled) {
      setLoomCanvas(null);
      return;
    }
    let cancelled = false;
    setLoomBusy(true);
    const t = setTimeout(() => {
      if (cancelled) return;
      try {
        const src = renderDesign();
        const { canvas, palette } = simulateWeave(src, { cellPx: loom.cellPx, yarnColors: loom.yarnColors });
        if (!cancelled) {
          setLoomCanvas(canvas);
          onLoomResult?.(palette);
        }
      } catch (e) {
        console.error('Loom simulation failed', e);
      } finally {
        if (!cancelled) setLoomBusy(false);
      }
    }, 650);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loom.enabled, loom.cellPx, loom.yarnColors, designKey, bgImg, scale, fontsTick]);

  const deselect = (e) => {
    const n = e.target;
    if (n === n.getStage() || !n.hasName?.('selectable')) onSelect(null);
  };

  return (
    <div className="stage-wrap" ref={wrapRef}>
      <div className="stage-frame" style={{ width: W * scale, height: H * scale }}>
        <Stage ref={stageRef} width={W * scale} height={H * scale} scaleX={scale} scaleY={scale} onMouseDown={deselect} onTouchStart={deselect}>
          <Layer ref={designRef}>
            <Rect width={W} height={H} fill={theme.swatches[2]} listening={false} />
            {bgImg && <KImage image={bgImg} width={W} height={H} listening={false} />}
            {back.map((o) => (
              <OverlayImage key={o.id} el={o.el} theme={theme} opacity={o.opacity} center={center} inset={borderInset} />
            ))}
            {subject && subjectCanvas && subject.visible && (
              <KImage
                ref={subjectRef}
                id="subject"
                name="selectable"
                image={subjectCanvas}
                x={subject.x}
                y={subject.y}
                width={subject.width}
                height={subject.height}
                offsetX={subject.width / 2}
                offsetY={subject.height / 2}
                rotation={subject.rotation}
                scaleX={subject.flipX ? -1 : 1}
                draggable
                onMouseDown={() => onSelect('subject')}
                onTap={() => onSelect('subject')}
                onDragEnd={(e) => onSubjectChange({ x: e.target.x(), y: e.target.y() })}
                onTransformEnd={(e) => {
                  const n = e.target;
                  const kx = Math.abs(n.scaleX());
                  const ky = Math.abs(n.scaleY());
                  n.scaleX(subject.flipX ? -1 : 1);
                  n.scaleY(1);
                  onSubjectChange({
                    x: n.x(), y: n.y(), rotation: n.rotation(),
                    width: Math.max(20, subject.width * kx), height: Math.max(20, subject.height * ky),
                  });
                }}
              />
            )}
            {front.map((o) => (
              <OverlayImage key={o.id} el={o.el} theme={theme} opacity={o.opacity} center={center} inset={borderInset} />
            ))}
            {texts.map((t) => (
              <TextNode key={t.id} t={t} onSelect={onSelect} onChange={onTextChange} fontsTick={fontsTick} />
            ))}
          </Layer>

          <Layer>
            {loomCanvas && (
              <KImage image={loomCanvas} width={W} height={H} opacity={loom.intensity} listening={false} />
            )}
            {showGuides && <Guides blanketSize={blanketSize} safeZoneIn={safeZoneIn} scale={scale} />}
            <Transformer
              ref={trRef}
              keepRatio
              rotateEnabled
              enabledAnchors={['top-left', 'top-right', 'bottom-left', 'bottom-right']}
              anchorSize={12}
              anchorCornerRadius={6}
              borderStroke="#e07a3f"
              anchorStroke="#e07a3f"
              anchorFill="#fff"
              boundBoxFunc={(oldB, newB) => (newB.width < 10 || newB.height < 10 ? oldB : newB)}
            />
          </Layer>
        </Stage>
        {loom.enabled && loomBusy && <div className="stage-badge">Weaving preview…</div>}
      </div>
      <div className="stage-dims">
        {W} × {H}px · {CANVAS_SPEC.aspectLabel} · {blanketSize.label} · zoom {Math.round(scale * 100)}%
      </div>
    </div>
  );
});

export default StudioCanvas;
