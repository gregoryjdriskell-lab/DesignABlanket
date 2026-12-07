/**
 * Composable overlay assets — crisp vector SVGs rendered at exact production
 * resolution (2732 x 2050). Each asset id from designPresets.DESIGN_ELEMENTS maps
 * to a builder here. Colours come from the active theme so overlays always match.
 */
import { CANVAS_SPEC } from '../data/designPresets.js';

const W = CANVAS_SPEC.width;
const H = CANVAS_SPEC.height;

const svgWrap = (defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${body}</svg>`;

/** Path of a rectangular band (outer rect minus inner rect), filled with evenodd. */
const band = (inset, thick) => {
  const o = inset, i = inset + thick;
  return `M${o} ${o}H${W - o}V${H - o}H${o}Z M${i} ${i}V${H - i}H${W - i}V${i}Z`;
};

function palette(theme, color) {
  const [dark, mid, light, accent, deep] = theme.swatches;
  return { dark, mid, light, accent, deep, main: color || dark };
}

/* ---------------------------- corner helpers ----------------------------- */
// Draw `shape` (designed for the top-left corner, origin at the corner) in all four corners.
const fourCorners = (shape, inset) =>
  [
    `translate(${inset} ${inset})`,
    `translate(${W - inset} ${inset}) scale(-1 1)`,
    `translate(${inset} ${H - inset}) scale(1 -1)`,
    `translate(${W - inset} ${H - inset}) scale(-1 -1)`,
  ]
    .map((t) => `<g transform="${t}">${shape}</g>`)
    .join('');

const star = (cx, cy, r, fill, points = 5, innerRatio = 0.45) => {
  const pts = [];
  for (let k = 0; k < points * 2; k++) {
    const a = (Math.PI / points) * k - Math.PI / 2;
    const rr = k % 2 ? r * innerRatio : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
};

const flower = (cx, cy, r, petal, center) => {
  let s = '';
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k;
    s += `<ellipse cx="${(cx + Math.cos(a) * r * 0.62).toFixed(1)}" cy="${(cy + Math.sin(a) * r * 0.62).toFixed(1)}" rx="${(r * 0.45).toFixed(1)}" ry="${(r * 0.3).toFixed(1)}" transform="rotate(${(a * 180) / Math.PI} ${(cx + Math.cos(a) * r * 0.62).toFixed(1)} ${(cy + Math.sin(a) * r * 0.62).toFixed(1)})" fill="${petal}"/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="${(r * 0.3).toFixed(1)}" fill="${center}"/>`;
};

const leaf = (x, y, len, angle, fill) =>
  `<path d="M0 0 Q ${len * 0.5} ${-len * 0.28} ${len} 0 Q ${len * 0.5} ${len * 0.28} 0 0Z" transform="translate(${x} ${y}) rotate(${angle})" fill="${fill}"/>`;

/* ------------------------------- builders -------------------------------- */
const BUILDERS = {
  'border-double': ({ c, inset }) =>
    svgWrap(
      '',
      `<rect x="${inset}" y="${inset}" width="${W - inset * 2}" height="${H - inset * 2}" fill="none" stroke="${c.main}" stroke-width="22"/>
       <rect x="${inset + 44}" y="${inset + 44}" width="${W - (inset + 44) * 2}" height="${H - (inset + 44) * 2}" fill="none" stroke="${c.accent}" stroke-width="10"/>`
    ),

  'border-greek': ({ c, inset }) => {
    const t = 96; // band thickness
    const tile = `<pattern id="gk" width="96" height="96" patternUnits="userSpaceOnUse" x="${inset}" y="${inset}">
      <rect width="96" height="96" fill="${c.light}"/>
      <path d="M8 88V8H80V64H32V32H56" fill="none" stroke="${c.main}" stroke-width="12" stroke-linecap="square"/></pattern>`;
    return svgWrap(tile, `<path d="${band(inset, t)}" fill="url(#gk)" fill-rule="evenodd"/>
      <rect x="${inset}" y="${inset}" width="${W - inset * 2}" height="${H - inset * 2}" fill="none" stroke="${c.main}" stroke-width="10"/>
      <rect x="${inset + t}" y="${inset + t}" width="${W - (inset + t) * 2}" height="${H - (inset + t) * 2}" fill="none" stroke="${c.main}" stroke-width="10"/>`);
  },

  'border-rope': ({ c, inset }) => {
    const t = 70;
    const tile = `<pattern id="rope" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="44" height="44" fill="${c.light}"/><rect width="26" height="44" fill="${c.accent}"/>
      <rect x="20" width="6" height="44" fill="${c.main}" opacity="0.55"/></pattern>`;
    return svgWrap(tile, `<path d="${band(inset, t)}" fill="url(#rope)" fill-rule="evenodd"/>
      <rect x="${inset}" y="${inset}" width="${W - inset * 2}" height="${H - inset * 2}" fill="none" stroke="${c.main}" stroke-width="8"/>
      <rect x="${inset + t}" y="${inset + t}" width="${W - (inset + t) * 2}" height="${H - (inset + t) * 2}" fill="none" stroke="${c.main}" stroke-width="8"/>`);
  },

  'border-lodge': ({ c, inset }) => {
    const t = 120;
    const tile = `<pattern id="lodge" width="120" height="120" patternUnits="userSpaceOnUse" x="${inset}" y="${inset}">
      <rect width="120" height="120" fill="${c.light}"/>
      <path d="M0 120 L60 30 L120 120Z" fill="${c.main}"/><path d="M30 120 L60 75 L90 120Z" fill="${c.mid}"/>
      <rect y="0" width="120" height="14" fill="${c.deep}"/></pattern>`;
    return svgWrap(tile, `<path d="${band(inset, t)}" fill="url(#lodge)" fill-rule="evenodd"/>
      <rect x="${inset + t}" y="${inset + t}" width="${W - (inset + t) * 2}" height="${H - (inset + t) * 2}" fill="none" stroke="${c.deep}" stroke-width="16"/>`);
  },

  'border-ornate': ({ c, inset }) => {
    const gold = c.accent;
    let beads = '';
    const step = 64, bIn = inset + 70;
    for (let x = bIn; x <= W - bIn; x += step) beads += `<circle cx="${x}" cy="${bIn}" r="13" fill="${gold}"/><circle cx="${x}" cy="${H - bIn}" r="13" fill="${gold}"/>`;
    for (let y = bIn + step; y < H - bIn; y += step) beads += `<circle cx="${bIn}" cy="${y}" r="13" fill="${gold}"/><circle cx="${W - bIn}" cy="${y}" r="13" fill="${gold}"/>`;
    const rosette = `<circle cx="0" cy="0" r="120" fill="${gold}"/><circle r="88" fill="${c.deep}"/>${flower(0, 0, 80, gold, c.light)}`;
    return svgWrap(
      '',
      `<path d="${band(inset, 140)}" fill="${c.deep}" fill-rule="evenodd"/>
       <rect x="${inset + 14}" y="${inset + 14}" width="${W - (inset + 14) * 2}" height="${H - (inset + 14) * 2}" fill="none" stroke="${gold}" stroke-width="16"/>
       <rect x="${inset + 126}" y="${inset + 126}" width="${W - (inset + 126) * 2}" height="${H - (inset + 126) * 2}" fill="none" stroke="${gold}" stroke-width="16"/>
       ${beads}${fourCorners(`<g transform="translate(70 70)">${rosette}</g>`, inset)}`
    );
  },

  'border-arches': ({ c, inset }) => {
    const t = 130;
    const tile = `<pattern id="arch" width="130" height="130" patternUnits="userSpaceOnUse" x="${inset}" y="${inset}">
      <rect width="130" height="130" fill="${c.light}"/>
      <path d="M10 130 V70 A55 55 0 0 1 120 70 V130Z" fill="${c.main}"/>
      <path d="M32 130 V75 A33 33 0 0 1 98 75 V130Z" fill="${c.mid}"/>
      <path d="M52 130 V80 A13 13 0 0 1 78 80 V130Z" fill="${c.accent}"/></pattern>`;
    return svgWrap(tile, `<path d="${band(inset, t)}" fill="url(#arch)" fill-rule="evenodd"/>`);
  },

  'border-retro': ({ theme, inset }) => {
    const cols = theme.swatches;
    let s = '';
    const t = 34;
    cols.slice(0, 4).forEach((col, i) => {
      const o = inset + i * t;
      s += `<path d="${band(o, t)}" fill="${col}" fill-rule="evenodd"/>`;
    });
    return svgWrap('', s);
  },

  'border-floral': ({ c, inset }) => {
    const t = 130;
    const tile = `<pattern id="vine" width="180" height="130" patternUnits="userSpaceOnUse" x="${inset}" y="${inset}">
      <rect width="180" height="130" fill="${c.light}"/>
      <path d="M0 65 C45 20 135 110 180 65" fill="none" stroke="${c.deep}" stroke-width="9"/>
      ${leaf(40, 48, 44, -40, c.deep)}${leaf(130, 84, 44, 140, c.deep)}
      ${flower(90, 65, 30, c.main, c.accent)}</pattern>`;
    return svgWrap(tile, `<path d="${band(inset, t)}" fill="url(#vine)" fill-rule="evenodd"/>
      <rect x="${inset}" y="${inset}" width="${W - inset * 2}" height="${H - inset * 2}" fill="none" stroke="${c.main}" stroke-width="10"/>
      <rect x="${inset + t}" y="${inset + t}" width="${W - (inset + t) * 2}" height="${H - (inset + t) * 2}" fill="none" stroke="${c.main}" stroke-width="10"/>`);
  },

  /* --- corners --- */
  'corners-flourish': ({ c, inset }) =>
    svgWrap(
      '',
      fourCorners(
        `<g fill="none" stroke="${c.main}" stroke-width="16" stroke-linecap="round">
           <path d="M40 360 C40 140 140 40 360 40"/>
           <path d="M90 300 C90 180 180 90 300 90"/>
           <path d="M360 40 C420 40 440 100 400 120 C370 135 345 105 365 85"/>
           <path d="M40 360 C40 420 100 440 120 400 C135 370 105 345 85 365"/>
         </g><circle cx="150" cy="150" r="26" fill="${c.accent}"/>`,
        inset + 20
      )
    ),

  'corners-floral': ({ c, inset }) =>
    svgWrap(
      '',
      fourCorners(
        `${leaf(60, 220, 120, -70, c.deep)}${leaf(220, 60, 120, -20, c.deep)}${leaf(140, 140, 110, -45, c.deep)}
         ${flower(110, 110, 90, c.main, c.accent)}${flower(250, 90, 55, c.mid, c.light)}${flower(90, 250, 55, c.mid, c.light)}`,
        inset + 10
      )
    ),

  'corners-compass': ({ c, inset }) =>
    svgWrap(
      '',
      fourCorners(
        `<g transform="translate(190 190)">
           <circle r="150" fill="none" stroke="${c.main}" stroke-width="10"/>
           ${star(0, 0, 140, c.main, 4, 0.22)}
           <g transform="rotate(45)">${star(0, 0, 95, c.accent, 4, 0.25)}</g>
           <circle r="16" fill="${c.light}"/>
         </g>`,
        inset + 10
      )
    ),

  'corners-stars': ({ c, inset }) =>
    svgWrap('', fourCorners(`${star(130, 130, 95, c.main)}${star(290, 90, 50, c.accent)}${star(90, 290, 50, c.accent)}`, inset)),

  /* --- blend masks --- */
  vignette: ({ c }) =>
    svgWrap(
      `<radialGradient id="vg" cx="0.5" cy="0.5" r="0.75">
         <stop offset="0.55" stop-color="${c.deep}" stop-opacity="0"/>
         <stop offset="1" stop-color="${c.deep}" stop-opacity="0.75"/></radialGradient>`,
      `<rect width="${W}" height="${H}" fill="url(#vg)"/>`
    ),

  'edge-fade': ({ c }) => {
    const f = 0.11; // fade depth (fraction)
    const g = (id, x1, y1, x2, y2) =>
      `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${c.light}" stop-opacity="1"/><stop offset="1" stop-color="${c.light}" stop-opacity="0"/></linearGradient>`;
    return svgWrap(
      g('t', 0, 0, 0, 1) + g('b', 0, 1, 0, 0) + g('l', 0, 0, 1, 0) + g('r', 1, 0, 0, 0),
      `<rect width="${W}" height="${H * f}" fill="url(#t)"/><rect y="${H * (1 - f)}" width="${W}" height="${H * f}" fill="url(#b)"/>
       <rect width="${W * f}" height="${H}" fill="url(#l)"/><rect x="${W * (1 - f)}" width="${W * f}" height="${H}" fill="url(#r)"/>`
    );
  },

  'backdrop-glow': ({ c, center }) => {
    const cx = center?.x ?? W / 2, cy = center?.y ?? H / 2;
    return svgWrap(
      `<radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${H * 0.55}">
         <stop offset="0" stop-color="${c.light}" stop-opacity="0.9"/><stop offset="1" stop-color="${c.light}" stop-opacity="0"/></radialGradient>`,
      `<rect width="${W}" height="${H}" fill="url(#glow)"/>`
    );
  },
};

/**
 * Build the SVG for an overlay.
 * @param {string} asset   asset id (designPresets DESIGN_ELEMENTS[].asset)
 * @param {object} theme   active theme
 * @param {object} opts    { inset (px), color, center:{x,y} }
 */
export function buildOverlaySvg(asset, theme, opts = {}) {
  const fn = BUILDERS[asset];
  if (!fn) return null;
  return fn({ theme, c: palette(theme, opts.color), inset: opts.inset ?? 70, center: opts.center });
}

export const svgToDataUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
