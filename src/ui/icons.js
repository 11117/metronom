import { t } from '../i18n.js';
import { el } from './dom.js';

// saját rajzolású, helyi SVG ikonok (nincs külső betöltés)
const PATHS = {
  previous: 'M6 5h2.5v14H6zM19 5v14l-9.5-7z',
  next: 'M15.5 5H18v14h-2.5zM5 5l9.5 7L5 19z',
  play: 'M7 4.5v15L20 12z',
  stop: 'M6 6h12v12H6z',
  update: 'M12 4a8 8 0 1 0 8 8h-2.5a5.5 5.5 0 1 1-1.6-3.9L13 11h7V4l-2.3 2.3A8 8 0 0 0 12 4z',
  expand: 'M4 4h6v2.5H6.5V10H4zM14 4h6v6h-2.5V6.5H14zM4 14h2.5v3.5H10V20H4zM17.5 14H20v6h-6v-2.5h3.5z',
  collapse: 'M7.5 4H10v6H4V7.5h3.5zM14 4h2.5v3.5H20V10h-6zM4 14h6v6H7.5v-3.5H4zM14 14h6v2.5h-3.5V20H14z',
  close: 'M6.8 5L12 10.2 17.2 5 19 6.8 13.8 12l5.2 5.2-1.8 1.8-5.2-5.2L6.8 19 5 17.2l5.2-5.2L5 6.8z',
  plus: 'M10.7 4h2.6v6.7H20v2.6h-6.7V20h-2.6v-6.7H4v-2.6h6.7z',
  up: 'M12 5l7 7-1.8 1.8-3.9-3.9V19h-2.6V9.9l-3.9 3.9L5 12z',
  down: 'M12 19l-7-7 1.8-1.8 3.9 3.9V5h2.6v9.1l3.9-3.9L19 12z',
  back: 'M5 12l7-7 1.8 1.8-3.9 3.9H19v2.6H9.9l3.9 3.9L12 19z',
  trash: 'M9 3h6l1 2h4v2H4V5h4zM6 9h12l-1 12H7z',
  pencil: 'M4 16.5L15 5.500 18.500 9 7.500 20H4zM16 4.500L17.500 3 21 6.500 19.500 8z',
  eraser: 'M14 4l6 6-9 9H7l-4-4zM6 14l-1 1 3 2h2l.500-.500zM13 19h8v2h-8z',
  undo: 'M9 4v4h5a6 6 0 0 1 0 12H8v-2.6h6a3.4 3.4 0 0 0 0-6.8H9v4L3 9.3z',
  fit: 'M3 5h2v14H3zM19 5h2v14h-2zM7 12l4-4v2.700h2V8l4 4-4 4v-2.700h-2V16z',
  columns: 'M3 4h8v16H3zM13 4h8v16h-8z',
  list: 'M3 5h3v3H3zM8 5h13v3H8zM3 10.500h3v3H3zM8 10.500h13v3H8zM3 16h3v3H3zM8 16h13v3H8z',
  tempo: 'M9 3h6l4 18H5zm1.8 2.5L8 18.500h8l-.700-3L12 17l-1-1.500 3.800-7-1.200-3z',
  music: 'M9 5l11-2v13.500a3 2.500 0 1 1-2-2.300V7l-7 1.300V18.500a3 2.500 0 1 1-2-2.300z',
  save: 'M10.700 3h2.600v9.500l3.200-3.200L18.300 11 12 17.300 5.700 11l1.800-1.700 3.200 3.200zM4 18.500h16V21H4z',
  upload: 'M12 3l6.300 6.300-1.800 1.700-3.200-3.200V17h-2.600V7.800L7.500 11 5.700 9.300zM4 18.500h16V21H4z',
  open: 'M4 4h7v2.500H6.500v11h11V13H20v7H4zM13 4h7v7h-2.500V8.300l-6.300 6.3-1.8-1.800L15.700 6.500H13z',
  theme: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zm0 2.500a6.500 6.500 0 0 1 0 13z',
  lock: 'M7 10V8a5 5 0 0 1 10 0v2h2v11H5V10zm2.500 0h5V8a2.500 2.500 0 0 0-5 0z',
  tap: 'M10 3.500a2 2 0 0 1 4 0V11l5 1.500v4L17 21h-7l-5-6.500L6.500 13 10 15z',
  mic: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11h2a5 5 0 0 0 10 0h2a7 7 0 0 1-5.800 6.900V21h-2.400v-3.100A7 7 0 0 1 5 11z',
  share: 'M17 3a3 3 0 1 1-2.300 4.900L9.900 10.700a3 3 0 0 1 0 2.600l4.800 2.800a3 3 0 1 1-1 1.700l-4.900-2.900a3 3 0 1 1 0-5.800l4.900-2.900A3 3 0 0 1 17 3z',
  copy: 'M8 3h12v14H8zM4 7h2.500v11.500H16V21H4z',
  pause: 'M9 5h6v2H9zM7 11h10v2H7zM9 17h6v2H9z',
};

export function icon(name) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'ico');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', PATHS[name]);
  svg.append(path);
  return svg;
}

// gomb felirata ikonnal; after: az ikon a szöveg után áll
export function setLabel(node, name, text, after = false) {
  const parts = [icon(name), el('span', { textContent: text })];
  node.classList.add('with-icon');
  node.replaceChildren(...(after ? parts.reverse() : parts));
  return node;
}

// csak ikon; a felolvasók a nevet kapják meg
export function iconOnly(node, name, label = node.ariaLabel) {
  node.ariaLabel = label;
  node.title = label;
  node.classList.add('with-icon');
  node.replaceChildren(icon(name));
  return node;
}

const BY_TEXT = new Map(Object.entries({
  'Bezárás': 'close', 'Illesztés': 'fit', 'Rajz': 'pencil', 'Radír': 'eraser', 'Visszavonás': 'undo',
  'Set list': 'list', 'Dal hozzáadása': 'plus', 'Új dal': 'music', 'Hozzáadás': 'plus', 'Verzió hozzáadása': 'plus',
  'Dal létrehozása': 'plus', 'Létrehozás': 'plus', 'Törlés': 'trash', 'Verzió törlése': 'trash', 'Dal törlése': 'trash',
  'Set list törlése': 'trash', 'Profil törlése': 'trash', 'Profil mentése': 'save', 'Szünet': 'pause',
  'Kotta megnyitása': 'music', 'Megnyitás nagyban / jegyzetelés': 'open', 'PDF mentése / megnyitása': 'open',
  'Biztonsági mentés letöltése': 'save', 'Mentés visszatöltése': 'upload', 'Kották importálása (ChordPro, PDF, terv JSON)': 'upload',
  'Megosztás': 'share', 'Set list megosztása': 'share', 'Link küldése': 'share', 'Fájl küldése': 'share', 'Link másolása': 'copy',
  'Fájl mentése': 'save', 'Link megnyitása': 'open', 'Megosztott anyag fogadása': 'upload', 'Set list ebből': 'list', 'Eltávolítás': 'trash',
  'Frissítés keresése': 'update', 'Mentés szövegfájlként': 'save', 'Téma váltása': 'theme', 'Alkalmazás telepítése': 'save', 'Adatok tartós tárolása': 'lock', 'Koppintsd a tempót': 'tap',
  'Összes dal': 'back', 'Összes set list': 'back', 'Cím, tempó, ütem szerkesztése': 'pencil', 'Saját hangolás': 'pencil',
}).map(([key, name]) => [t(key), name]));
const GLYPHS = { '↑': 'up', '↓': 'down', '✕': 'close', '+': 'plus' };

// a felirat alapján teszi fel az ikont; ismeretlen feliratú elemhez nem nyúl
export function withIcon(node) {
  const text = node.textContent;
  if (BY_TEXT.has(text)) return setLabel(node, BY_TEXT.get(text), text);
  // a léptetők saját „+” gombja (.btn) marad, csak a kis kerek gombok kapnak ikont
  if (GLYPHS[text] && node.classList.contains('chip')) return iconOnly(node, GLYPHS[text], node.ariaLabel ?? text);
  return node;
}
