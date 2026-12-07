/**
 * designPresets.js
 * -----------------------------------------------------------------------------
 * Single source of truth for the Blanket Studio preset library.
 * It drives BOTH:
 *   1. the UI cards (name, description, swatches, preview gradient), and
 *   2. the server-side prompt-enrichment engine (hidden prompt modifiers,
 *      negative prompts, textile/yarn rules).
 *
 * The server imports this exact file (server/lib/promptEngine.js), so editing a
 * preset here updates the studio and the AI pipeline at once.
 * Keep it plain ESM data — no React, no browser APIs.
 * -----------------------------------------------------------------------------
 */

/** Production canvas spec — every export is exactly this size. */
export const CANVAS_SPEC = {
  baseWidth: 1366,
  baseHeight: 1025,
  scale: 2,
  width: 2732,
  height: 2050,
  aspectLabel: '4:3',
  colorSpace: 'sRGB',
};

/**
 * Textile rules appended to every prompt. Jacquard looms render the image as
 * a grid of yarn crossings with a limited yarn palette, so we steer the model
 * toward bold shapes, clear value contrast and few fine gradients.
 */
export const TEXTILE_RULES = {
  prompt: [
    'designed for a jacquard woven cotton throw blanket',
    'bold readable shapes with clear silhouettes',
    'strong light/dark value contrast between subject and background',
    'limited cohesive palette of roughly 8 to 12 distinct yarn colors',
    'broad color areas, avoid hairline details and micro-texture',
    'avoid smooth photographic gradients and neon or fluorescent colors',
    'no tiny text, no small lettering',
    'important subjects kept well inside the edges with a calm outer border area for the fringe',
  ].join(', '),
  negative: [
    'text', 'letters', 'watermark', 'signature', 'logo', 'tiny details',
    'noise', 'film grain', 'jpeg artifacts', 'neon colors', 'blurry',
    'cropped faces', 'subject touching the edge', 'frame cut off',
  ].join(', '),
  // Used by the client "Weave readiness" checks.
  recommendedYarnColors: { min: 6, max: 14 },
  minTextCapHeightInches: 1.25,
};

/* ----------------------------------------------------------------------------
 * CURATED THEMES
 * --------------------------------------------------------------------------*/
export const THEMES = [
  {
    id: 'heirloom-tapestry',
    name: 'Heirloom Tapestry & Vintage Floral',
    tagline: 'Botanical borders, heritage tones',
    description:
      'Rich botanical borders, muted heritage tones and classic tapestry framing — like a treasured family throw.',
    swatches: ['#6B2E3A', '#B58A5A', '#E9DCC0', '#4F5D3A', '#2E2A36'],
    previewGradient: 'linear-gradient(135deg,#6B2E3A 0%,#B58A5A 45%,#E9DCC0 100%)',
    prompt:
      'heirloom tapestry composition, ornate vintage floral border of roses, peonies and trailing leaves, ' +
      'muted heritage palette of burgundy, antique gold, sage green and cream, symmetrical tapestry framing, ' +
      'old-world woven textile feeling, warm and nostalgic',
    negative: 'modern neon, cartoon, harsh saturation',
    defaultElements: ['element-border-floral', 'element-corners-flourish'],
    recommendedStyles: ['vintage-engraving', 'tapestry-weave', 'oil-painting'],
  },
  {
    id: 'coastal-nautical',
    name: 'Coastal & Nautical Retreat',
    tagline: 'Weathered navy, rope & compass',
    description:
      'Weathered navy and cream with subtle rope and compass border motifs and sunlit coastal warmth.',
    swatches: ['#1F3A5F', '#F3EBDD', '#7FA7C4', '#C9A46A', '#B8442F'],
    previewGradient: 'linear-gradient(135deg,#1F3A5F 0%,#7FA7C4 55%,#F3EBDD 100%)',
    prompt:
      'coastal nautical retreat, weathered navy and cream, soft sea blue and sandy gold accents, ' +
      'subtle braided rope border with compass rose corner motifs, sunlit beach-house warmth, gentle waves, ' +
      'lighthouse and sailboat silhouettes in the distance',
    negative: 'tropical neon, stormy darkness',
    defaultElements: ['element-border-rope', 'element-corners-compass'],
    recommendedStyles: ['watercolor', 'flat-vector', 'vintage-engraving'],
  },
  {
    id: 'rustic-cabin',
    name: 'Rustic Cabin & Mountain Lodge',
    tagline: 'Pines, earth tones, lodge quilt',
    description:
      'Pine silhouettes, warm earth tones and lodge quilt-inspired geometric framing.',
    swatches: ['#2F4A36', '#8C3B2A', '#D9C7A3', '#3B2F2A', '#A86B3C'],
    previewGradient: 'linear-gradient(135deg,#2F4A36 0%,#8C3B2A 55%,#D9C7A3 100%)',
    prompt:
      'rustic mountain lodge, layered pine tree silhouettes and mountain ridgelines, warm earth tones of ' +
      'evergreen, rust red, timber brown and oat cream, lodge quilt-inspired geometric framing with ' +
      'triangle and diamond bands, cozy cabin warmth at golden hour',
    negative: 'tropical, beach, pastel candy colors',
    defaultElements: ['element-border-lodge'],
    recommendedStyles: ['woodcut', 'flat-vector', 'tapestry-weave'],
  },
  {
    id: 'pet-royal',
    name: 'Pet Portrait Royal / Classic',
    tagline: 'Velvet backdrop, ornate frame',
    description:
      'A regal portrait for pets: velvet/tapestry backdrop, ornate woven border frame and warm studio lighting.',
    swatches: ['#4A1E2C', '#C9A14A', '#1E2A3A', '#E8D9B5', '#7A2E2E'],
    previewGradient: 'linear-gradient(135deg,#4A1E2C 0%,#7A2E2E 45%,#C9A14A 100%)',
    prompt:
      'classic royal portrait setting, rich velvet drapery and damask tapestry backdrop, ornate gilded ' +
      'woven border frame, warm studio portrait lighting with soft rim light, deep burgundy, navy and antique ' +
      'gold, regal and dignified, old-master painting atmosphere',
    negative: 'cartoon, busy clutter, other animals, modern room',
    defaultElements: ['element-border-ornate', 'element-vignette'],
    recommendedStyles: ['oil-painting', 'tapestry-weave', 'vintage-engraving'],
  },
  {
    id: 'modern-boho',
    name: 'Modern Boho & Terracotta',
    tagline: 'Arches, clay, sage & cream',
    description:
      'Arch motifs in warm clay, sage and cream — clean bold shapes that are ideal for yarn contrast.',
    swatches: ['#C66B3D', '#E8C39E', '#8A9A5B', '#5E3A2E', '#F4E9DA'],
    previewGradient: 'linear-gradient(135deg,#C66B3D 0%,#E8C39E 55%,#8A9A5B 100%)',
    prompt:
      'modern boho design, layered rainbow arch motifs and sun arcs, warm terracotta clay, sage green, ' +
      'sand and cream, clean bold flat shapes with crisp edges, minimal organic botanicals, ' +
      'calm earthy mid-century boho mood',
    negative: 'neon, ocean, snow, clutter',
    defaultElements: ['element-border-arches'],
    recommendedStyles: ['flat-vector', 'woodcut', 'tapestry-weave'],
  },
  {
    id: 'memorial-keepsake',
    name: 'Memorial & Family Keepsake',
    tagline: 'Heavenly light, floral corners',
    description:
      'Soft heavenly light, subtle floral corner accents and high-clarity portrait focus for keepsakes and memorials.',
    swatches: ['#3E4A61', '#D8C8A8', '#F5F1EA', '#9DB4C0', '#B08D57'],
    previewGradient: 'linear-gradient(135deg,#3E4A61 0%,#9DB4C0 50%,#F5F1EA 100%)',
    prompt:
      'serene keepsake composition, soft heavenly sky with gentle light rays through clouds, subtle floral ' +
      'accents in the corners, high-clarity portrait focus on the central subject, dove-gray, soft blue, ' +
      'ivory and muted gold, peaceful, dignified and timeless',
    negative: 'dark gloomy, harsh, busy, cartoon',
    defaultElements: ['element-corners-floral', 'element-vignette'],
    recommendedStyles: ['watercolor', 'oil-painting', 'photoreal'],
  },
  {
    id: 'retro-bold',
    name: 'Retro 80s/90s Bold Graphic',
    tagline: 'Color blocking & geometry',
    description:
      'Vibrant high-contrast color blocking and nostalgic 80s/90s geometric patterns — squiggles, triangles, stripes.',
    swatches: ['#1B1B3A', '#FF4F79', '#2EC4B6', '#FFD23F', '#7B2CBF'],
    previewGradient: 'linear-gradient(135deg,#7B2CBF 0%,#FF4F79 45%,#FFD23F 75%,#2EC4B6 100%)',
    prompt:
      'retro 80s 90s bold graphic design, vibrant high-contrast color blocking, nostalgic memphis-style ' +
      'geometric patterns, squiggles, triangles, confetti shapes and stripes, hot pink, teal, sunny yellow, ' +
      'purple and deep navy, energetic and fun',
    negative: 'muted, muddy, photographic gradients, fluorescent glow',
    defaultElements: ['element-border-retro'],
    recommendedStyles: ['flat-vector', 'pop-art'],
  },
];

/* ----------------------------------------------------------------------------
 * ART STYLES — how the image is rendered
 * --------------------------------------------------------------------------*/
export const STYLES = [
  {
    id: 'tapestry-weave',
    name: 'Tapestry Weave',
    description: 'Flat woven-tapestry look with crisp color blocks — the most loom-friendly.',
    prompt: 'flat woven tapestry illustration, crisp color blocking, posterized tones, textile-ready artwork',
    weaveScore: 5,
  },
  {
    id: 'flat-vector',
    name: 'Bold Flat Vector',
    description: 'Clean vector shapes and solid fills. Weaves very cleanly.',
    prompt: 'bold flat vector illustration, clean shapes, solid fills, minimal gradients, graphic design',
    weaveScore: 5,
  },
  {
    id: 'woodcut',
    name: 'Woodcut / Linocut',
    description: 'Carved-print look with strong outlines and limited ink colors.',
    prompt: 'woodcut linocut print style, strong carved outlines, limited ink colors, high contrast',
    weaveScore: 4,
  },
  {
    id: 'vintage-engraving',
    name: 'Vintage Botanical Engraving',
    description: 'Antique plate illustration with hand-tinted color.',
    prompt: 'vintage botanical engraving with hand-tinted color, antique illustration plate, bold linework',
    weaveScore: 3,
  },
  {
    id: 'storybook',
    name: 'Storybook Illustration',
    description: "Soft, friendly children's-book painting.",
    prompt: "children's storybook illustration, soft gouache painting, rounded friendly shapes",
    weaveScore: 4,
  },
  {
    id: 'watercolor',
    name: 'Soft Watercolor',
    description: 'Painterly washes — keep contrast up for weaving.',
    prompt: 'watercolor painting with defined edges and confident washes, not muddy, readable shapes',
    weaveScore: 3,
  },
  {
    id: 'oil-painting',
    name: 'Classic Oil Painting',
    description: 'Rich painterly portrait style with depth.',
    prompt: 'classic oil painting, rich color, painterly brushwork, gallery portrait lighting',
    weaveScore: 3,
  },
  {
    id: 'pop-art',
    name: 'Pop Art',
    description: 'Punchy halftone-free pop art with outlines.',
    prompt: 'pop art illustration, thick outlines, flat saturated (not neon) colors, no halftone dots',
    weaveScore: 4,
  },
  {
    id: 'photoreal',
    name: 'Photographic',
    description: 'Photo-realistic. Least loom-friendly — fine detail is lost in yarn.',
    prompt: 'photorealistic, natural lighting, sharp focus, high dynamic range kept moderate',
    weaveScore: 2,
  },
];

/* ----------------------------------------------------------------------------
 * REAL DESIGN ELEMENTS / OVERLAYS
 * Composable, crisp vector layers rendered on the canvas (client/src/lib/overlayAssets.js
 * turns each `asset` id into an SVG at exact production resolution). They are NOT
 * left to the AI, so borders stay symmetrical and text is always spelled right.
 *   - zIndex 'front'  → drawn above the subject
 *   - zIndex 'back'   → drawn between the background and the subject
 *   - `prompt` is optional: when set, the AI is told to leave room for / echo the element.
 * --------------------------------------------------------------------------*/
export const DESIGN_ELEMENTS = [
  // Woven-style borders
  { id: 'element-border-floral', group: 'Borders', name: 'Woven Floral Vine', asset: 'border-floral', zIndex: 'front',
    prompt: 'leave a calm outer band for a woven floral vine border' },
  { id: 'element-border-rope', group: 'Borders', name: 'Braided Rope', asset: 'border-rope', zIndex: 'front',
    prompt: 'leave a calm outer band for a braided rope border' },
  { id: 'element-border-lodge', group: 'Borders', name: 'Lodge Quilt Band', asset: 'border-lodge', zIndex: 'front',
    prompt: 'leave a calm outer band for a geometric quilt border' },
  { id: 'element-border-ornate', group: 'Borders', name: 'Ornate Gilded Frame', asset: 'border-ornate', zIndex: 'front',
    prompt: 'leave a calm outer band for an ornate gilded frame' },
  { id: 'element-border-arches', group: 'Borders', name: 'Boho Arch Band', asset: 'border-arches', zIndex: 'front',
    prompt: 'leave a calm outer band for a boho arch border' },
  { id: 'element-border-retro', group: 'Borders', name: 'Retro Stripe Band', asset: 'border-retro', zIndex: 'front',
    prompt: 'leave a calm outer band for a retro stripe border' },
  { id: 'element-border-double', group: 'Borders', name: 'Classic Double Rule', asset: 'border-double', zIndex: 'front' },
  { id: 'element-border-greek', group: 'Borders', name: 'Greek Key', asset: 'border-greek', zIndex: 'front' },

  // Corner flourishes
  { id: 'element-corners-flourish', group: 'Corners', name: 'Scroll Flourishes', asset: 'corners-flourish', zIndex: 'front' },
  { id: 'element-corners-floral', group: 'Corners', name: 'Floral Corners', asset: 'corners-floral', zIndex: 'front' },
  { id: 'element-corners-compass', group: 'Corners', name: 'Compass Roses', asset: 'corners-compass', zIndex: 'front' },
  { id: 'element-corners-stars', group: 'Corners', name: 'Star Corners', asset: 'corners-stars', zIndex: 'front' },

  // Blend masks
  { id: 'element-vignette', group: 'Blend', name: 'Soft Vignette', asset: 'vignette', zIndex: 'front',
    description: 'Darkens/softens the edges so the subject pops in yarn.' },
  { id: 'element-edge-fade', group: 'Blend', name: 'Edge Fade to Theme', asset: 'edge-fade', zIndex: 'front',
    description: 'Fades the outer edge into the theme base color — blends into the fringe.' },
  { id: 'element-backdrop-glow', group: 'Blend', name: 'Subject Glow (behind)', asset: 'backdrop-glow', zIndex: 'back',
    description: 'Soft radial light behind the cutout subject.' },
];

/** Starter text layers for the typography/monogram tool. */
export const TEXT_TEMPLATES = [
  { id: 'family-name', label: 'Family Name', text: 'The Andersons', fontId: 'script', sizeIn: 4, y: 0.86 },
  { id: 'established', label: 'Established Date', text: 'EST. 2012', fontId: 'serif', sizeIn: 2, y: 0.93 },
  { id: 'monogram', label: 'Monogram', text: 'A', fontId: 'serif', sizeIn: 8, y: 0.5 },
  { id: 'memorial', label: 'Memorial Quote', text: 'Forever in our hearts', fontId: 'script', sizeIn: 3, y: 0.12 },
  { id: 'pet-name', label: 'Pet Name', text: 'Sir Biscuit', fontId: 'serif', sizeIn: 3.5, y: 0.88 },
];

/** Fonts offered for the personalization text layer (system-safe stacks). */
export const TEXT_FONTS = [
  { id: 'serif', name: 'Playfair (Serif)', css: '"Playfair Display", Georgia, serif', weight: 700 },
  { id: 'script', name: 'Great Vibes (Script)', css: '"Great Vibes", "Brush Script MT", cursive', weight: 400 },
  { id: 'slab', name: 'Roboto Slab', css: '"Roboto Slab", Rockwell, serif', weight: 700 },
  { id: 'block', name: 'Bebas (Block Caps)', css: '"Bebas Neue", Impact, sans-serif', weight: 400 },
  { id: 'cinzel', name: 'Cinzel (Engraved)', css: 'Cinzel, "Trajan Pro", serif', weight: 700 },
];

export const findTheme = (id) => THEMES.find((t) => t.id === id) || THEMES[0];
export const findStyle = (id) => STYLES.find((s) => s.id === id) || null;
export const findElements = (ids = []) => DESIGN_ELEMENTS.filter((e) => ids.includes(e.id));

export const findFont = (id) => TEXT_FONTS.find((f) => f.id === id) || TEXT_FONTS[0];

export default { CANVAS_SPEC, TEXTILE_RULES, THEMES, STYLES, DESIGN_ELEMENTS, TEXT_TEMPLATES, TEXT_FONTS };
