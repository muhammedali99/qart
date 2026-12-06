/**
 * Builds an accent- and case-insensitive regex source for free-text search,
 * so that "ecran" matches "Écran" and "salammbo" matches "Salammbô".
 */
const ACCENT_CLASSES = {
  a: 'aàâäáã',
  c: 'cç',
  e: 'eéèêë',
  i: 'iîïíì',
  o: 'oôöóò',
  u: 'uùûüú',
  y: 'yÿ',
  n: 'nñ',
};

const REVERSE = Object.entries(ACCENT_CLASSES).reduce((acc, [base, chars]) => {
  for (const ch of chars) acc[ch] = base;
  return acc;
}, {});

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function accentInsensitive(term) {
  return [...term.toLowerCase()]
    .map((ch) => {
      const base = REVERSE[ch];
      return base ? `[${ACCENT_CLASSES[base]}]` : escapeRegex(ch);
    })
    .join('');
}

/** Splits a query into at most 6 terms of 1–40 chars. */
function tokenize(q) {
  return String(q || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    .map((t) => t.slice(0, 40));
}

module.exports = { accentInsensitive, escapeRegex, tokenize };
