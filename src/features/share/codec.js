// Megosztási formátum. A link a teljes adatot hordozza (a # utáni rész nem jut el a szerverre).
// A kapott adat idegen forrás: minden mezőt ellenőrzünk és korlátozunk.
import { METERS } from '../../audio/meter.js';

export const LIMITS = { code: 500000, json: 5e6, songs: 500, lists: 50, items: 500, text: 200000, pdf: 28e6 };

const toBase64Url = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromBase64Url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function pipe(bytes, transform, max) {
  const reader = new Blob([bytes]).stream().pipeThrough(transform).getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) { await reader.cancel(); throw new Error('túl nagy'); }
    parts.push(value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

export async function encode(payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  if (typeof CompressionStream !== 'function') return `j${toBase64Url(bytes)}`;
  return `z${toBase64Url(await pipe(bytes, new CompressionStream('deflate-raw'), LIMITS.json))}`;
}

export async function decode(code) {
  if (code.length > LIMITS.code || !/^[zj][A-Za-z0-9_-]+$/.test(code)) throw new Error('hibás link');
  let bytes = fromBase64Url(code.slice(1));
  if (code[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'), LIMITS.json);
  return validate(JSON.parse(new TextDecoder().decode(bytes)));
}

// teljes linkből vagy csak a kódból
export const codeFrom = (text) => text.trim().replace(/^.*#\/import\//, '');

const need = (ok) => { if (!ok) throw new Error('hibás megosztás'); };
const str = (v, max) => String(v ?? '').slice(0, max);
const array = (v, max) => { need(Array.isArray(v) && v.length <= max); return v; };
const bpm = (v) => Math.min(300, Math.max(30, Math.round(Number(v)) || 100));
const meter = (v) => (Object.hasOwn(METERS, v) ? v : '4/4');
const index = (v, length) => { need(Number.isInteger(v) && v >= 0 && v < length); return v; };

export function validate(data) {
  need(data?.zenesz === 1);
  const songs = array(data.songs, LIMITS.songs).map((s) => ({
    title: str(s?.title, 100) || '?', bpm: bpm(s?.bpm), meter: meter(s?.meter), accent: s?.accent !== false,
    charts: array(s?.charts ?? [], 20).map((c) => {
      need(['text', 'chordpro', 'staff', 'pdf'].includes(c?.format));
      const base = { format: c.format, label: str(c.label, 60) };
      if (c.format !== 'pdf') return { ...base, content: str(c.content, LIMITS.text) };
      need(typeof c.pdf === 'string' && c.pdf.length <= LIMITS.pdf);
      return { ...base, pdf: c.pdf, name: str(c.name, 120), text: str(c.text, LIMITS.text) };
    }),
  }));
  const lists = array(data.lists ?? [], LIMITS.lists).map((l) => ({
    name: str(l?.name, 60) || '?',
    items: array(l?.items, LIMITS.items).map((i) => {
      const song = index(i?.s, songs.length);
      return {
        s: song, bpm: bpm(i.bpm), meter: meter(i.meter), accent: i.accent !== false,
        unit: ['none', 'bars', 'min'].includes(i.unit) ? i.unit : 'none',
        value: Math.min(999, Math.max(1, Math.round(Number(i.value)) || 4)),
        chart: Number.isInteger(i.chart) && songs[song].charts[i.chart] ? i.chart : null,
      };
    }),
  }));
  need(songs.length || lists.length);
  return { zenesz: 1, songs, lists };
}
