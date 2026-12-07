import { CheckCircle2, AlertTriangle, Info, Ruler, Scan, Download } from 'lucide-react';

const ICON = { ok: CheckCircle2, warn: AlertTriangle, info: Info };

export default function RightPanel({
  checks, loom, setLoom, yarnPalette, blanketSizes, blanketSizeId, setBlanketSizeId, safeZoneIn, setSafeZoneIn,
  background, onExport, lastExport, busy,
}) {
  return (
    <aside className="rightpanel">
      <div className="panel">
        <h3><Scan size={15} /> Weave Readiness</h3>
        <ul className="checks">
          {checks.length === 0 && <li className="muted small">Add a photo, text or generate a design.</li>}
          {checks.map((c, i) => {
            const I = ICON[c.level];
            return (
              <li key={i} className={c.level}>
                <I size={14} /> <span>{c.text}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="panel">
        <h3><Ruler size={15} /> Blanket & Safe Zone</h3>
        <select className="input" value={blanketSizeId} onChange={(e) => setBlanketSizeId(e.target.value)}>
          {blanketSizes.map((b) => (
            <option key={b.id} value={b.id}>{b.label}</option>
          ))}
        </select>
        <label className="slider">
          <span>Safe-zone margin <b>{safeZoneIn}″</b></span>
          <input type="range" min={0.75} max={4} step={0.25} value={safeZoneIn} onChange={(e) => setSafeZoneIn(Number(e.target.value))} />
        </label>
        <p className="hint">Red band = 0.75″ fringe/trim loss. Green dashed line = safe zone for faces & text.</p>
      </div>

      <div className={`panel ${loom.enabled ? '' : 'dim'}`}>
        <h3>
          <label className="check strong">
            <input type="checkbox" checked={loom.enabled} onChange={(e) => setLoom((l) => ({ ...l, enabled: e.target.checked }))} /> Woven Loom Preview
          </label>
        </h3>
        <label className="slider">
          <span>Thread density <b>{loom.cellPx <= 3 ? 'Fine' : loom.cellPx <= 5 ? 'Medium' : 'Coarse'}</b></span>
          <input type="range" min={3} max={9} step={1} value={10 - loom.cellPx + 2} onChange={(e) => setLoom((l) => ({ ...l, cellPx: 12 - Number(e.target.value) }))} />
        </label>
        <label className="slider">
          <span>Yarn colours <b>{loom.yarnColors}</b></span>
          <input type="range" min={4} max={16} value={loom.yarnColors} onChange={(e) => setLoom((l) => ({ ...l, yarnColors: Number(e.target.value) }))} />
        </label>
        <label className="slider">
          <span>Simulation strength <b>{Math.round(loom.intensity * 100)}%</b></span>
          <input type="range" min={0.2} max={1} step={0.05} value={loom.intensity} onChange={(e) => setLoom((l) => ({ ...l, intensity: Number(e.target.value) }))} />
        </label>
        {loom.enabled && yarnPalette && (
          <>
            <div className="small muted">Simulated yarn palette</div>
            <div className="yarn-palette">
              {yarnPalette.map((p) => (
                <span key={p.hex} style={{ background: p.hex, flexGrow: Math.max(0.4, p.share * 30) }} title={`${p.hex} · ${(p.share * 100).toFixed(1)}%`} />
              ))}
            </div>
          </>
        )}
        <p className="hint">Quantises the design to a yarn palette on a 2/2 twill thread grid so you can judge detail loss and contrast. Never exported.</p>
      </div>

      <div className="panel">
        <h3><Download size={15} /> Export</h3>
        <div className="spec">
          <div><span>Size</span><b>2732 × 2050 px</b></div>
          <div><span>Base</span><b>1366 × 1025 @2x</b></div>
          <div><span>Colour</span><b>sRGB + ICC</b></div>
          <div><span>Background</span><b>{background ? background.provider : 'theme fill'}</b></div>
        </div>
        <div className="row gap">
          <button className="btn dark grow" disabled={!!busy} onClick={() => onExport('png')}>PNG</button>
          <button className="btn dark grow" disabled={!!busy} onClick={() => onExport('jpg')}>JPG</button>
        </div>
        {lastExport?.exportedAssetUrl && (
          <p className="small">
            Pipeline asset: <a href={lastExport.exportedAssetUrl} target="_blank" rel="noreferrer">{lastExport.exportedAssetUrl}</a>
          </p>
        )}
      </div>
    </aside>
  );
}
