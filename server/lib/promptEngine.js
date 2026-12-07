/**
 * Prompt-enrichment engine.
 * user prompt + theme hidden modifiers + style + design elements + textile rules
 * → a single, loom-friendly prompt (plus a negative prompt for models that take one).
 */
import {
  TEXTILE_RULES,
  findTheme,
  findStyle,
  findElements,
} from '../../client/src/data/designPresets.js';

const clean = (s = '') => String(s).replace(/\s+/g, ' ').trim().slice(0, 1200);

export function buildPrompt({ prompt = '', themeId, styleId, elementIds = [], mode = 'text', hasSubject = false } = {}) {
  const theme = findTheme(themeId);
  const style = findStyle(styleId);
  const elements = findElements(elementIds).filter((e) => e.prompt);

  const parts = [];
  const user = clean(prompt);

  if (mode === 'composite' && hasSubject) {
    parts.push(
      'Keep the masked foreground subject exactly as it is — same face, identity, pose, fur/hair and clothing.',
      'Generate a cohesive new background scene around the subject and harmonize the lighting direction, ' +
        'color temperature and soft contact shadows so the subject sits naturally in the scene.'
    );
    if (user) parts.push(`Scene: ${user}.`);
  } else if (mode === 'background') {
    parts.push('A themed background scene for a blanket with an open, uncluttered center area where a portrait will be placed.');
    if (user) parts.push(`Scene: ${user}.`);
  } else {
    parts.push(user ? `${user}.` : `A beautiful ${theme.name} blanket design.`);
  }

  parts.push(`Theme: ${theme.prompt}.`);
  if (style) parts.push(`Art style: ${style.prompt}.`);
  if (elements.length) parts.push(`Design elements: ${elements.map((e) => e.prompt).join('; ')}.`);
  parts.push('Composition: landscape 4:3 throw-blanket artwork, main subject centered inside the inner safe area.');
  parts.push(`Textile requirements: ${TEXTILE_RULES.prompt}.`);
  parts.push('Do not render any words, letters, numbers or watermarks.');

  const negative = [TEXTILE_RULES.negative, theme.negative].filter(Boolean).join(', ');
  return { prompt: parts.join(' '), negative, theme, style, elements };
}
