import { STRINGS } from './i18n/strings.js';

export const LANGUAGES = { hu: 'Magyar', en: 'English', de: 'Deutsch', fr: 'Français', pl: 'Polski', it: 'Italiano', sk: 'Slovenčina', es: 'Español' };
const ORDER = ['en', 'de', 'fr', 'pl', 'it', 'sk', 'es']; // a STRINGS sorainak sorrendje

function detect() {
  if (typeof document === 'undefined') return 'hu'; // automata tesztek
  try {
    const chosen = sessionStorage.getItem('zenesz-lang'); // csak a mostani megnyitásra érvényes
    if (chosen in LANGUAGES) return chosen;
  } catch { /* privát mód */ }
  const system = (navigator.languages?.[0] ?? navigator.language ?? '').slice(0, 2).toLowerCase();
  return system in LANGUAGES ? system : 'en';
}
export const lang = detect();

const table = new Map(STRINGS.trim().split('\n').map((line) => { const [key, ...rest] = line.split('|'); return [key, rest]; }));

export function t(key, params = {}) {
  const text = lang === 'hu' ? key : table.get(key)?.[ORDER.indexOf(lang)] ?? key;
  return text.replace(/\{(\w+)\}/g, (all, name) => params[name] ?? all);
}
export function setLanguage(code) {
  try { sessionStorage.setItem('zenesz-lang', code); } catch { return; }
  location.reload();
}
// angol, francia, olasz és spanyol jelölésben a H hang neve B
const usesB = ['en', 'fr', 'it', 'es'].includes(lang);
export const noteLabel = (name) => (usesB ? name.replace(/^H/, 'B') : name);
export const toInternalNotes = (text) => (usesB ? text.replace(/B([b♭])?/g, (all, flat) => (flat ? 'B' : 'H')) : text);
