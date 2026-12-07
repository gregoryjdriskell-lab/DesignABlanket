import { History, X } from 'lucide-react';

export default function HistoryStrip({ history, activeId, onPick, onClear }) {
  return (
    <div className="history">
      <div className="history-label">
        <History size={14} /> Variations
      </div>
      <div className="history-items">
        {history.length === 0 && <span className="muted small">Generated designs appear here — click one to use it as the background.</span>}
        {history.map((h) => (
          <button key={h.id} className={`history-item ${activeId === h.id ? 'active' : ''}`} onClick={() => onPick(h)} title={`${h.mode} · ${h.provider}\n${h.userPrompt || ''}`}>
            <img src={h.url} alt="" loading="lazy" />
            <span>{h.mode === 'composite' ? 'AI blend' : h.mode}</span>
          </button>
        ))}
      </div>
      {activeId && (
        <button className="icon-btn" title="Remove background (use theme fill)" onClick={onClear}>
          <X size={14} />
        </button>
      )}
    </div>
  );
}
