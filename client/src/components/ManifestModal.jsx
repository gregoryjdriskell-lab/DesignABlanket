import { X, Copy, Download } from 'lucide-react';

export default function ManifestModal({ manifest, onClose }) {
  const json = JSON.stringify(manifest, null, 2);
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = `blanket-manifest_${manifest.themeId}.json`;
    a.click();
  };
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Design Manifest</h3>
          <div className="row gap">
            <button className="btn ghost sm" onClick={() => navigator.clipboard?.writeText(json)}><Copy size={14} /> Copy</button>
            <button className="btn ghost sm" onClick={download}><Download size={14} /> Download</button>
            <button className="icon-btn" onClick={onClose}><X size={16} /></button>
          </div>
        </div>
        <p className="hint">The complete design state — use it to re-open designs, or hand it to Customily / a webhook alongside the exported asset.</p>
        <pre>{json}</pre>
      </div>
    </div>
  );
}
