import { useState } from 'react';
import { Sparkles, Download, Loader2, FileJson, ChevronDown } from 'lucide-react';

const GEN_LABEL = {
  text: 'Generate Design',
  background: 'Generate Background',
  composite: 'Generate AI Blend',
};

export default function TopBar({ health, busy, genMode, onGenerate, onExport, onShowManifest }) {
  const [menu, setMenu] = useState(false);
  const provider = health?.providers?.find((p) => p.id === health.activeProvider);
  return (
    <header className="topbar">
      <div className="brand">
        <div className="logo">
          <svg viewBox="0 0 32 32" width="26" height="26"><rect x="3" y="6" width="26" height="20" rx="2" fill="#b4532a" /><path d="M3 10h26M3 22h26" stroke="#f3e6cf" strokeWidth="2" strokeDasharray="2 2" /></svg>
        </div>
        <div>
          <div className="brand-name">Blanket Studio</div>
          <div className="brand-sub">Woven jacquard artwork · 2732 × 2050</div>
        </div>
      </div>

      <div className="topbar-center">
        {health && (
          <span className={`provider-badge ${health.demoMode ? 'demo' : ''}`} title={health.demoMode ? 'No AI key configured — procedural demo backgrounds. Add OPENAI_API_KEY / FAL_KEY / REPLICATE_API_TOKEN to .env' : ''}>
            {health.ok === false ? 'API offline' : health.demoMode ? 'Demo mode' : provider?.label}
          </span>
        )}
        {busy && (
          <span className="busy">
            <Loader2 size={14} className="spin" /> {busy.label} {busy.pct != null ? `${busy.pct}%` : ''}
          </span>
        )}
      </div>

      <div className="actions">
        <button className="btn ghost" onClick={onShowManifest} title="View design manifest JSON">
          <FileJson size={16} /> Manifest
        </button>
        <button className="btn primary" disabled={!!busy} onClick={onGenerate}>
          {busy ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />} {GEN_LABEL[genMode]}
        </button>
        <div className="split">
          <button className="btn dark" disabled={!!busy} onClick={() => onExport('png')}>
            <Download size={16} /> Export Print-Ready (2732 × 2050 PNG)
          </button>
          <button className="btn dark caret" disabled={!!busy} onClick={() => setMenu((m) => !m)} aria-label="More export formats">
            <ChevronDown size={16} />
          </button>
          {menu && (
            <div className="menu" onMouseLeave={() => setMenu(false)}>
              <button onClick={() => { setMenu(false); onExport('png'); }}>PNG · lossless sRGB</button>
              <button onClick={() => { setMenu(false); onExport('jpg'); }}>JPG · max quality (100, 4:4:4)</button>
              <hr />
              <button onClick={() => { setMenu(false); onExport('png', 'url'); }}>Send PNG to pipeline (URL + manifest)</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
