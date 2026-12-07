import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CANVAS_SPEC, THEMES, findTheme, findFont, findStyle, TEXT_TEMPLATES, TEXTILE_RULES } from './data/designPresets.js';
import StudioCanvas from './components/StudioCanvas.jsx';
import Sidebar from './components/Sidebar.jsx';
import TopBar from './components/TopBar.jsx';
import RightPanel from './components/RightPanel.jsx';
import HistoryStrip from './components/HistoryStrip.jsx';
import ManifestModal from './components/ManifestModal.jsx';
import { getHealth, generate, exportFile } from './lib/api.js';
import { removeBackground } from './lib/bgRemoval.js';
import { autoCropAlpha, blendCutout, canvasToBlob, loadImage } from './lib/imageUtils.js';
import { buildManifest } from './lib/manifest.js';

const W = CANVAS_SPEC.width;
const H = CANVAS_SPEC.height;

const BLANKET_SIZES = [
  { id: '60x45', w: 60, h: 45, label: '60″ × 45″ throw' },
  { id: '80x60', w: 80, h: 60, label: '80″ × 60″ large throw' },
  { id: '50x37.5', w: 50, h: 37.5, label: '50″ × 37.5″ lap' },
];

let uid = 0;
const newId = (p) => `${p}_${Date.now().toString(36)}${(uid++).toString(36)}`;

export default function App() {
  const [health, setHealth] = useState(null);
  const [mode, setMode] = useState('photo'); // 'photo' | 'text'
  const [themeId, setThemeId] = useState(THEMES[0].id);
  const theme = findTheme(themeId);
  const [styleId, setStyleId] = useState(theme.recommendedStyles[0]);
  const [overlays, setOverlays] = useState(theme.defaultElements.map((id) => ({ id, opacity: 1 })));
  const [prompt, setPrompt] = useState('');
  const [background, setBackground] = useState(null);
  const [history, setHistory] = useState([]);

  const [subject, setSubject] = useState(null);
  const [subjectCutout, setSubjectCutout] = useState(null); // cropped transparent canvas
  const [aiBlend, setAiBlend] = useState(true);
  const [keepCutoutOnTop, setKeepCutoutOnTop] = useState(true);

  const [texts, setTexts] = useState([]);
  const [selectedId, setSelectedId] = useState(null);

  const [showGuides, setShowGuides] = useState(true);
  const [blanketSizeId, setBlanketSizeId] = useState('60x45');
  const blanketSize = BLANKET_SIZES.find((b) => b.id === blanketSizeId);
  const [safeZoneIn, setSafeZoneIn] = useState(1.5);
  const [loom, setLoom] = useState({ enabled: false, cellPx: 5, yarnColors: 10, intensity: 1 });
  const [yarnPalette, setYarnPalette] = useState(null);

  const [busy, setBusy] = useState(null); // { label, pct }
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [lastExport, setLastExport] = useState(null);
  const [showManifest, setShowManifest] = useState(false);

  const canvasRef = useRef(null);
  const ppi = W / blanketSize.w;

  useEffect(() => {
    getHealth().then(setHealth).catch(() => setHealth({ ok: false }));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  /* ----------------------------- theme ----------------------------- */
  const chooseTheme = (id) => {
    const t = findTheme(id);
    setThemeId(id);
    setStyleId(t.recommendedStyles[0]);
    // Swap border/corner elements for the theme defaults; keep blend masks the user chose.
    setOverlays((prev) => {
      const keep = prev.filter((o) => !o.id.includes('border') && !o.id.includes('corners') && !t.defaultElements.includes(o.id));
      return [...t.defaultElements.map((eid) => ({ id: eid, opacity: 1 })), ...keep];
    });
  };

  const toggleOverlay = (id) =>
    setOverlays((prev) => (prev.some((o) => o.id === id) ? prev.filter((o) => o.id !== id) : [...prev, { id, opacity: 1 }]));
  const setOverlayOpacity = (id, opacity) => setOverlays((prev) => prev.map((o) => (o.id === id ? { ...o, opacity } : o)));

  /* ---------------------------- subject ---------------------------- */
  const subjectCanvas = useMemo(
    () => (subjectCutout && subject ? blendCutout(subjectCutout, { feather: subject.feather, bottomFade: subject.bottomFade }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [subjectCutout, subject?.feather, subject?.bottomFade]
  );

  const placeCutout = (cut, meta) => {
    // Fit inside the safe zone, ~72% of canvas height, centred.
    const maxH = H * 0.72;
    const maxW = W * 0.6;
    const k = Math.min(maxH / cut.height, maxW / cut.width);
    setSubjectCutout(cut);
    setSubject({
      name: meta.name,
      engine: meta.engine,
      x: W / 2,
      y: H / 2 + H * 0.04,
      width: cut.width * k,
      height: cut.height * k,
      rotation: 0,
      flipX: false,
      feather: 15,
      bottomFade: 0,
      visible: true,
    });
    setSelectedId('subject');
  };

  const handleUpload = async (file, { skipRemoval = false } = {}) => {
    if (!file) return;
    setError(null);
    try {
      if (skipRemoval) {
        const url = URL.createObjectURL(file);
        const img = await loadImage(url);
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0);
        URL.revokeObjectURL(url);
        placeCutout(c, { name: file.name, engine: 'none' });
        return;
      }
      setBusy({ label: 'Preparing photo…', pct: null });
      const { blob, engine } = await removeBackground(file, {
        onProgress: ({ stage, pct }) => setBusy({ label: stage, pct }),
      });
      const url = URL.createObjectURL(blob);
      const img = await loadImage(url);
      URL.revokeObjectURL(url);
      placeCutout(autoCropAlpha(img), { name: file.name, engine });
      setToast(`Subject isolated with ${engine}`);
    } catch (e) {
      console.error(e);
      setError(`Background removal failed: ${e.message}`);
    } finally {
      setBusy(null);
    }
  };

  const updateSubject = useCallback((patch) => setSubject((s) => (s ? { ...s, ...patch } : s)), []);

  /* ----------------------------- text ------------------------------ */
  const addText = (tplId) => {
    const tpl = TEXT_TEMPLATES.find((t) => t.id === tplId) || TEXT_TEMPLATES[0];
    const t = {
      id: newId('text'),
      text: tpl.text,
      fontId: tpl.fontId,
      fontSize: Math.round(tpl.sizeIn * ppi),
      color: theme.swatches[0],
      stroke: true,
      strokeColor: theme.swatches[2],
      letterSpacing: tpl.fontId === 'cinzel' || tpl.fontId === 'block' ? 4 : 0,
      x: W / 2,
      y: H * tpl.y,
      rotation: 0,
      align: 'center',
    };
    setTexts((prev) => [...prev, t]);
    setSelectedId(t.id);
  };
  const updateText = useCallback((id, patch) => setTexts((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t))), []);
  const removeText = (id) => {
    setTexts((prev) => prev.filter((t) => t.id !== id));
    setSelectedId((s) => (s === id ? null : s));
  };

  // Delete key removes selected text
  useEffect(() => {
    const onKey = (e) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId?.startsWith('text_') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) {
        removeText(selectedId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /* --------------------------- generate ---------------------------- */
  const genMode = mode === 'text' ? 'text' : subject && aiBlend ? 'composite' : 'background';

  const runGenerate = async () => {
    setError(null);
    const label =
      genMode === 'composite' ? 'AI blending subject into theme…' : genMode === 'background' ? 'Generating themed background…' : 'Generating blanket design…';
    setBusy({ label, pct: null });
    try {
      let subjectBlob = null;
      if (genMode === 'composite') {
        const c = canvasRef.current.renderSubjectOnly();
        subjectBlob = await canvasToBlob(c, 'image/png');
      }
      const res = await generate({
        mode: genMode,
        prompt,
        themeId,
        styleId,
        elementIds: overlays.map((o) => o.id),
        seed: Math.random().toString(36).slice(2),
        subjectBlob,
        placement: subjectBlob ? { x: 0, y: 0, width: W, height: H } : null,
      });
      const entry = { ...res, themeId, styleId, userPrompt: prompt };
      setBackground(entry);
      setHistory((h) => [entry, ...h].slice(0, 24));
      if (genMode === 'composite' && !keepCutoutOnTop) updateSubject({ visible: false });
      if (genMode === 'composite' && keepCutoutOnTop) updateSubject({ visible: true });
      setToast(res.demo ? 'Demo background generated (add an API key for real AI art)' : `Generated with ${res.provider} in ${(res.ms / 1000).toFixed(1)}s`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  /* ---------------------------- export ----------------------------- */
  const manifestState = {
    mode, themeId, styleId, prompt, background, subject: mode === 'photo' ? subject : null, overlays, texts, blanketSize, safeZoneIn,
    themeBaseColor: theme.swatches[2], exportedAssetUrl: lastExport?.exportedAssetUrl,
  };
  const manifest = buildManifest(manifestState);

  const runExport = async (format, delivery = 'download') => {
    setError(null);
    setSelectedId(null);
    setBusy({ label: `Rendering ${W}×${H} ${format.toUpperCase()}…`, pct: null });
    try {
      await new Promise((r) => setTimeout(r, 30));
      const c = canvasRef.current.renderDesign();
      const blob = await canvasToBlob(c, 'image/png');
      const filename = `blanket_${themeId}`;
      const res = await exportFile({ blob, format, filename, manifest, delivery });
      if (delivery === 'url') {
        setLastExport(res);
        const finalManifest = { ...manifest, exportedAssetUrl: res.exportedAssetUrl };
        // Embedding hook: notify a parent customizer (e.g. Customily iframe host).
        if (window.parent !== window) {
          window.parent.postMessage({ type: 'blanket-studio:export', manifest: finalManifest, ...res }, '*');
        }
        setToast(`Stored ${res.width}×${res.height} ${format.toUpperCase()} — URL ready for pipeline`);
        setShowManifest(true);
      } else {
        if (res.width !== W || res.height !== H) throw new Error(`Export size mismatch ${res.width}x${res.height}`);
        const a = document.createElement('a');
        a.href = URL.createObjectURL(res.blob);
        a.download = `${filename}_${W}x${H}.${format}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        setToast(`Exported ${res.width}×${res.height} ${format.toUpperCase()} (sRGB, print-ready)`);
      }
    } catch (e) {
      setError(`Export failed: ${e.message}`);
    } finally {
      setBusy(null);
    }
  };

  /* ------------------------ readiness checks ----------------------- */
  const checks = useMemo(() => {
    const out = [];
    const safe = safeZoneIn * ppi;
    const inside = (b) => b.x0 >= safe && b.y0 >= safe && b.x1 <= W - safe && b.y1 <= H - safe;
    if (mode === 'photo' && subject?.visible) {
      const r = (subject.rotation * Math.PI) / 180;
      const hw = (Math.abs(Math.cos(r)) * subject.width + Math.abs(Math.sin(r)) * subject.height) / 2;
      const hh = (Math.abs(Math.sin(r)) * subject.width + Math.abs(Math.cos(r)) * subject.height) / 2;
      // Only the top + sides matter much for a bottom-faded bust; flag top/sides.
      const b = { x0: subject.x - hw, y0: subject.y - hh, x1: subject.x + hw, y1: subject.bottomFade > 0 ? H / 2 : subject.y + hh };
      out.push(
        inside(b)
          ? { level: 'ok', text: 'Subject sits inside the safe zone' }
          : { level: 'warn', text: 'Subject crosses the safe zone — faces near the fringe may be trimmed' }
      );
    }
    const mctx = document.createElement('canvas').getContext('2d');
    texts.forEach((t) => {
      const f = findFont(t.fontId);
      mctx.font = `${f.weight >= 600 ? 'bold ' : ''}${t.fontSize}px ${f.css}`;
      const w = mctx.measureText(t.text).width + (t.letterSpacing || 0) * t.text.length;
      const b = { x0: t.x - w / 2, x1: t.x + w / 2, y0: t.y - t.fontSize / 2, y1: t.y + t.fontSize / 2 };
      const capIn = (t.fontSize * 0.7) / ppi;
      const min = TEXTILE_RULES.minTextCapHeightInches * (t.fontId === 'script' ? 1.4 : 1);
      const label = `“${t.text.slice(0, 18)}${t.text.length > 18 ? '…' : ''}”`;
      if (!inside(b)) out.push({ level: 'warn', text: `${label} extends past the safe zone` });
      if (capIn < min) out.push({ level: 'warn', text: `${label} is ${capIn.toFixed(2)}″ tall — under ${min.toFixed(2)}″ may blur in yarn` });
      else out.push({ level: 'ok', text: `${label} is legible at ${capIn.toFixed(2)}″` });
    });
    const style = findStyle(styleId);
    if (style && style.weaveScore <= 2) out.push({ level: 'warn', text: `${style.name} style loses fine detail when woven` });
    if (yarnPalette && loom.enabled) {
      const used = yarnPalette.filter((p) => p.share > 0.01).length;
      out.push({ level: used > TEXTILE_RULES.recommendedYarnColors.max ? 'warn' : 'ok', text: `${used} dominant yarn colours in loom simulation` });
    }
    if (!background) out.push({ level: 'info', text: 'No background yet — the theme base colour will be used' });
    return out;
  }, [mode, subject, texts, safeZoneIn, ppi, styleId, yarnPalette, loom.enabled, background]);

  const designKey = JSON.stringify([manifest.backgroundLayer, manifest.subjectLayer, manifest.overlayLayers, manifest.customText, themeId]);

  return (
    <div className="app">
      <TopBar
        health={health}
        busy={busy}
        genMode={genMode}
        onGenerate={runGenerate}
        onExport={runExport}
        onShowManifest={() => setShowManifest(true)}
      />
      <div className="workspace">
        <Sidebar
          mode={mode}
          setMode={setMode}
          theme={theme}
          themeId={themeId}
          onTheme={chooseTheme}
          styleId={styleId}
          setStyleId={setStyleId}
          overlays={overlays}
          toggleOverlay={toggleOverlay}
          setOverlayOpacity={setOverlayOpacity}
          prompt={prompt}
          setPrompt={setPrompt}
          subject={subject}
          updateSubject={updateSubject}
          onUpload={handleUpload}
          onClearSubject={() => { setSubject(null); setSubjectCutout(null); setSelectedId(null); }}
          aiBlend={aiBlend}
          setAiBlend={setAiBlend}
          keepCutoutOnTop={keepCutoutOnTop}
          setKeepCutoutOnTop={setKeepCutoutOnTop}
          texts={texts}
          addText={addText}
          updateText={updateText}
          removeText={removeText}
          selectedId={selectedId}
          setSelectedId={setSelectedId}
          ppi={ppi}
          busy={busy}
        />

        <main className="center">
          <div className="canvas-toolbar">
            <label className={`chip-toggle ${showGuides ? 'on' : ''}`}>
              <input type="checkbox" checked={showGuides} onChange={(e) => setShowGuides(e.target.checked)} /> Safe-zone guides
            </label>
            <label className={`chip-toggle ${loom.enabled ? 'on' : ''}`}>
              <input type="checkbox" checked={loom.enabled} onChange={(e) => setLoom((l) => ({ ...l, enabled: e.target.checked }))} /> Woven Loom Preview
            </label>
            <span className="muted small">Preview overlays never appear in exports.</span>
          </div>
          <StudioCanvas
            ref={canvasRef}
            theme={theme}
            background={background}
            subject={mode === 'photo' ? subject : null}
            subjectCanvas={subjectCanvas}
            overlays={overlays}
            texts={texts}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onSubjectChange={updateSubject}
            onTextChange={updateText}
            showGuides={showGuides}
            blanketSize={blanketSize}
            safeZoneIn={safeZoneIn}
            loom={loom}
            onLoomResult={setYarnPalette}
            designKey={designKey}
          />
          <HistoryStrip history={history} activeId={background?.id} onPick={setBackground} onClear={() => setBackground(null)} />
        </main>

        <RightPanel
          checks={checks}
          loom={loom}
          setLoom={setLoom}
          yarnPalette={yarnPalette}
          blanketSizes={BLANKET_SIZES}
          blanketSizeId={blanketSizeId}
          setBlanketSizeId={setBlanketSizeId}
          safeZoneIn={safeZoneIn}
          setSafeZoneIn={setSafeZoneIn}
          background={background}
          onExport={runExport}
          lastExport={lastExport}
          busy={busy}
        />
      </div>

      {error && (
        <div className="toast error" onClick={() => setError(null)}>
          {error}
        </div>
      )}
      {toast && !error && <div className="toast">{toast}</div>}
      {showManifest && <ManifestModal manifest={manifest} onClose={() => setShowManifest(false)} />}
    </div>
  );
}
