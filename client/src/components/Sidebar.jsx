import { useRef, useState } from 'react';
import {
  Image as ImageIcon, Type, Upload, Wand2, Sparkles, Trash2, FlipHorizontal2, Crosshair, Eye, EyeOff,
  ChevronDown, Palette, Frame, Plus, Layers,
} from 'lucide-react';
import { THEMES, STYLES, DESIGN_ELEMENTS, TEXT_TEMPLATES, TEXT_FONTS, CANVAS_SPEC } from '../data/designPresets.js';

function Section({ title, icon: Icon, children, defaultOpen = true, right }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={`section ${open ? 'open' : ''}`}>
      <button className="section-head" onClick={() => setOpen((o) => !o)}>
        {Icon && <Icon size={15} />}
        <span>{title}</span>
        {right}
        <ChevronDown size={15} className="chev" />
      </button>
      {open && <div className="section-body">{children}</div>}
    </section>
  );
}

function Slider({ label, value, min, max, step = 1, onChange, suffix = '' }) {
  return (
    <label className="slider">
      <span>
        {label}
        <b>
          {value}
          {suffix}
        </b>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function PhotoPanel({ subject, updateSubject, onUpload, onClearSubject, aiBlend, setAiBlend, keepCutoutOnTop, setKeepCutoutOnTop, busy }) {
  const inputRef = useRef(null);
  const [skip, setSkip] = useState(false);
  const [drag, setDrag] = useState(false);
  const pick = (f) => f && onUpload(f, { skipRemoval: skip });

  return (
    <>
      <div
        className={`dropzone ${drag ? 'drag' : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
      >
        <Upload size={22} />
        <div>
          <b>{subject ? 'Replace photo' : 'Upload a photo'}</b>
          <span>Person, couple, pet or family · JPG/PNG/WebP</span>
        </div>
        <input ref={inputRef} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      <label className="check">
        <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} /> Photo is already a transparent cutout (skip removal)
      </label>
      {busy?.pct != null && (
        <div className="progress"><div style={{ width: `${busy.pct}%` }} /></div>
      )}

      {subject && (
        <div className="subject-card">
          <div className="row between">
            <span className="small muted">
              {subject.name} · cutout: {subject.engine}
            </span>
            <button className="icon-btn" title="Remove subject" onClick={onClearSubject}><Trash2 size={14} /></button>
          </div>
          <div className="row gap">
            <button className="btn ghost sm" onClick={() => updateSubject({ flipX: !subject.flipX })}><FlipHorizontal2 size={14} /> Flip</button>
            <button className="btn ghost sm" onClick={() => updateSubject({ x: CANVAS_SPEC.width / 2, y: CANVAS_SPEC.height / 2, rotation: 0 })}><Crosshair size={14} /> Center</button>
            <button className="btn ghost sm" onClick={() => updateSubject({ visible: !subject.visible })}>
              {subject.visible ? <EyeOff size={14} /> : <Eye size={14} />} {subject.visible ? 'Hide' : 'Show'}
            </button>
          </div>
          <Slider
            label="Size"
            value={Math.round((subject.height / CANVAS_SPEC.height) * 100)}
            min={10}
            max={130}
            suffix="% of height"
            onChange={(v) => {
              const h = (v / 100) * CANVAS_SPEC.height;
              updateSubject({ height: h, width: (subject.width / subject.height) * h });
            }}
          />
          <Slider label="Edge feather" value={subject.feather} min={0} max={100} onChange={(v) => updateSubject({ feather: v })} />
          <Slider label="Bottom fade" value={subject.bottomFade} min={0} max={60} suffix="%" onChange={(v) => updateSubject({ bottomFade: v })} />
          <p className="hint">Drag the subject on the canvas; use the corner handles to scale/rotate.</p>
        </div>
      )}

      <div className="blend-box">
        <label className="check strong">
          <input type="checkbox" checked={aiBlend} onChange={(e) => setAiBlend(e.target.checked)} disabled={!subject} />
          <Wand2 size={14} /> AI Blend — generate the scene <i>around</i> the subject
        </label>
        <p className="hint">
          {aiBlend && subject
            ? 'The cutout and its exact placement are sent to the AI (inpainting), which paints a themed scene and harmonises light & colour around it.'
            : 'Generates a themed background only; your cutout stays a separate, movable layer.'}
        </p>
        {aiBlend && subject && (
          <label className="check">
            <input type="checkbox" checked={keepCutoutOnTop} onChange={(e) => setKeepCutoutOnTop(e.target.checked)} /> Keep original cutout on top (exact face fidelity)
          </label>
        )}
      </div>
    </>
  );
}

function TextPanel({ texts, addText, updateText, removeText, selectedId, setSelectedId, ppi, theme }) {
  return (
    <>
      <div className="template-row">
        {TEXT_TEMPLATES.map((t) => (
          <button key={t.id} className="btn ghost sm" onClick={() => addText(t.id)}>
            <Plus size={12} /> {t.label}
          </button>
        ))}
      </div>
      {texts.length === 0 && <p className="hint">Text is rendered as crisp vector type (never AI-generated), so names and dates are always spelled right.</p>}
      {texts.map((t) => (
        <div key={t.id} className={`text-card ${selectedId === t.id ? 'selected' : ''}`} onClick={() => setSelectedId(t.id)}>
          <div className="row gap">
            <input className="input grow" value={t.text} onChange={(e) => updateText(t.id, { text: e.target.value })} />
            <button className="icon-btn" title="Delete" onClick={(e) => { e.stopPropagation(); removeText(t.id); }}><Trash2 size={14} /></button>
          </div>
          <div className="row gap">
            <select className="input grow" value={t.fontId} onChange={(e) => updateText(t.id, { fontId: e.target.value })}>
              {TEXT_FONTS.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
            <input type="color" value={t.color} onChange={(e) => updateText(t.id, { color: e.target.value })} title="Text colour" />
          </div>
          <div className="swatch-row">
            {theme.swatches.map((c) => (
              <button key={c} className="swatch-dot" style={{ background: c }} title={c} onClick={() => updateText(t.id, { color: c })} />
            ))}
          </div>
          <Slider
            label="Size"
            value={Number((t.fontSize / ppi).toFixed(1))}
            min={0.5}
            max={14}
            step={0.1}
            suffix="″"
            onChange={(v) => updateText(t.id, { fontSize: v * ppi })}
          />
          <Slider label="Letter spacing" value={t.letterSpacing || 0} min={0} max={40} onChange={(v) => updateText(t.id, { letterSpacing: v })} />
          <div className="row gap">
            <label className="check">
              <input type="checkbox" checked={t.stroke} onChange={(e) => updateText(t.id, { stroke: e.target.checked })} /> Outline
            </label>
            {t.stroke && <input type="color" value={t.strokeColor} onChange={(e) => updateText(t.id, { strokeColor: e.target.value })} />}
          </div>
        </div>
      ))}
    </>
  );
}

export default function Sidebar(p) {
  const groups = DESIGN_ELEMENTS.reduce((acc, e) => ((acc[e.group] ||= []).push(e), acc), {});
  return (
    <aside className="sidebar">
      <div className="mode-switch" role="tablist">
        <button role="tab" className={p.mode === 'photo' ? 'active' : ''} onClick={() => p.setMode('photo')}>
          <ImageIcon size={15} /> Upload Photo
        </button>
        <button role="tab" className={p.mode === 'text' ? 'active' : ''} onClick={() => p.setMode('text')}>
          <Type size={15} /> Prompt Only
        </button>
      </div>

      {p.mode === 'photo' && (
        <Section title="Photo & Cutout" icon={Upload}>
          <PhotoPanel {...p} />
        </Section>
      )}

      <Section title={p.mode === 'photo' ? 'Scene Description' : 'Describe Your Blanket'} icon={Sparkles}>
        <textarea
          className="input"
          rows={4}
          placeholder={
            p.mode === 'photo'
              ? 'Optional: e.g. "autumn porch with pumpkins and maple leaves"'
              : 'e.g. "A cozy lakeside cabin at dusk with a canoe, loons and pine trees"'
          }
          value={p.prompt}
          onChange={(e) => p.setPrompt(e.target.value)}
        />
        <p className="hint">Your words are merged with the theme’s hidden prompt modifiers and textile colour/contrast rules.</p>
      </Section>

      <Section title="Theme" icon={Palette}>
        <div className="theme-grid">
          {THEMES.map((t) => (
            <button key={t.id} className={`theme-card ${p.themeId === t.id ? 'active' : ''}`} onClick={() => p.onTheme(t.id)} title={t.description}>
              <div className="theme-preview" style={{ background: t.previewGradient }}>
                <div className="theme-swatches">
                  {t.swatches.map((c) => (
                    <span key={c} style={{ background: c }} />
                  ))}
                </div>
              </div>
              <div className="theme-name">{t.name}</div>
              <div className="theme-tag">{t.tagline}</div>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Art Style" icon={Layers}>
        <div className="chip-grid">
          {STYLES.map((s) => (
            <button
              key={s.id}
              className={`chip ${p.styleId === s.id ? 'active' : ''} ${p.theme.recommendedStyles.includes(s.id) ? 'rec' : ''}`}
              onClick={() => p.setStyleId(s.id)}
              title={s.description}
            >
              {s.name}
              <span className="weave-dots" title={`Weave-friendliness ${s.weaveScore}/5`}>{'●'.repeat(s.weaveScore)}{'○'.repeat(5 - s.weaveScore)}</span>
            </button>
          ))}
        </div>
        <p className="hint">● = weave-friendliness. Outlined chips are recommended for this theme.</p>
      </Section>

      <Section title="Design Elements & Borders" icon={Frame}>
        {Object.entries(groups).map(([group, els]) => (
          <div key={group} className="el-group">
            <div className="el-group-title">{group}</div>
            {els.map((e) => {
              const active = p.overlays.find((o) => o.id === e.id);
              return (
                <div key={e.id} className={`el-row ${active ? 'on' : ''}`}>
                  <label className="check">
                    <input type="checkbox" checked={!!active} onChange={() => p.toggleOverlay(e.id)} />
                    {e.name}
                    {e.zIndex === 'back' && <span className="tag">behind</span>}
                  </label>
                  {active && (
                    <input
                      className="mini-range"
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={active.opacity}
                      title="Opacity"
                      onChange={(ev) => p.setOverlayOpacity(e.id, Number(ev.target.value))}
                    />
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </Section>

      <Section title="Custom Text & Monogram" icon={Type}>
        <TextPanel {...p} />
      </Section>
    </aside>
  );
}
