import { t } from '../../i18n.js';
export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'H'];
const BOTTOM = { treble: 30, bass: 18 }; // E4, illetve G2 diatonikus sorszáma
export const step = (pitch) => Number(pitch.slice(1)) * 7 + LETTERS.indexOf(pitch[0]);

export function parseStaff(content) {
  try {
    const data = JSON.parse(content);
    if (Array.isArray(data.notes)) return data;
  } catch { /* üres vagy sérült */ }
  return { clef: 'treble', meter: '4/4', notes: [] };
}

// rögzített 1000 egység széles lap, hogy a későbbi rajzréteg ne csússzon el
export function layout({ meter, notes }) {
  const [num, den] = meter.split('/').map(Number);
  const barLength = num * 4 / den;
  let x = 110, line = 0, filled = 0;
  return notes.map((note) => {
    if (x > 940) { x = 110; line++; }
    const placed = { ...note, x, line };
    x += 58;
    filled += 4 / note.dur;
    if (filled >= barLength - 1e-9) { placed.bar = true; filled = 0; x += 24; }
    return placed;
  });
}

export function renderStaff(data, selected = -1, onSelect = null) {
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs, text) => {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text) node.textContent = text;
    return node;
  };
  const placed = layout(data);
  const lines = (placed.at(-1)?.line ?? 0) + 1;
  const svg = make('svg', { viewBox: `0 0 1000 ${lines * 160}`, class: 'staff', role: 'img', 'aria-label': `Kotta, ${data.notes.length} hang` });
  const stroke = (x1, y1, x2, y2, w = 2) => svg.append(make('line', { x1, y1, x2, y2, stroke: 'currentColor', 'stroke-width': w }));
  for (let l = 0; l < lines; l++) {
    const top = l * 160 + 50;
    for (let i = 0; i < 5; i++) stroke(20, top + i * 14, 980, top + i * 14, 1.5);
    svg.append(make('text', { x: 24, y: top + 38, 'font-size': 26, fill: 'currentColor' }, data.clef === 'bass' ? t('F-kulcs') : t('G-kulcs')));
  }
  placed.forEach((n, i) => {
    const top = n.line * 160 + 50, bottom = top + 56;
    const g = make('g', { class: i === selected ? 'note-g selected' : 'note-g' });
    g.append(make('rect', { x: n.x - 26, y: top - 40, width: 52, height: 136, fill: 'transparent' }));
    const line = (x1, y1, x2, y2) => g.append(make('line', { x1, y1, x2, y2, stroke: 'currentColor', 'stroke-width': 2.5 }));
    if (!n.pitch) {
      g.append(make('text', { x: n.x, y: top + 36, 'text-anchor': 'middle', 'font-size': 24, fill: 'currentColor' }, `${t('szün.')} 1/${n.dur}`));
    } else {
      const pos = step(n.pitch) - BOTTOM[data.clef];
      const y = bottom - pos * 7;
      for (let p = -2; p >= pos; p -= 2) line(n.x - 16, bottom - p * 7, n.x + 16, bottom - p * 7);
      for (let p = 10; p <= pos; p += 2) line(n.x - 16, bottom - p * 7, n.x + 16, bottom - p * 7);
      g.append(make('ellipse', { cx: n.x, cy: y, rx: 9, ry: 6.5, stroke: 'currentColor', 'stroke-width': 2.5, fill: n.dur >= 4 ? 'currentColor' : 'none' }));
      if (n.acc) g.append(make('text', { x: n.x - 26, y: y + 8, 'font-size': 24, fill: 'currentColor' }, n.acc));
      if (n.dur > 1) {
        const up = pos < 4, sx = n.x + (up ? 8 : -8), end = y + (up ? -42 : 42);
        line(sx, y, sx, end);
        if (n.dur === 8) line(sx, end, sx + 12, end + (up ? 18 : -18));
      }
    }
    if (onSelect) g.addEventListener('click', () => onSelect(i));
    svg.append(g);
    if (n.bar) stroke(n.x + 41, top, n.x + 41, bottom);
  });
  return svg;
}
