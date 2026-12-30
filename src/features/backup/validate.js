import { t } from '../../i18n.js';
export const STORES = ['songs', 'chartVersions', 'annotations', 'setLists', 'setListItems', 'tuningProfiles', 'blobs'];
const str = (v) => typeof v === 'string';
const num = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
const meters = ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '9/8', '12/8'];
const staffOk = (content) => {
  if (!content) return true;
  try { return JSON.parse(content).notes.every((n) => (n.pitch === null || /^[CDEFGAH][0-8]$/.test(n.pitch)) && [1, 2, 4, 8].includes(n.dur)); } catch { return false; }
};
const RULES = {
  songs: (r) => str(r.title),
  chartVersions: (r) => str(r.songId) && str(r.label) && str(r.content) && ['text', 'chordpro', 'staff', 'pdf'].includes(r.format) && (r.format !== 'staff' || staffOk(r.content)),
  annotations: (r) => str(r.chartVersionId) && Array.isArray(r.strokes) && r.strokes.every((s) => /^#[0-9a-f]{6}$/i.test(s.color) && Array.isArray(s.points) && s.points.length && s.points.every((p) => p.length === 3 && p.every(Number.isFinite))),
  setLists: (r) => str(r.name),
  setListItems: (r) => str(r.setListId) && str(r.songId) && num(r.position, -1e9, 1e9) && num(r.bpm, 30, 300) && meters.includes(r.meter) && ['none', 'bars', 'min'].includes(r.duration?.unit) && num(r.duration.value, 1, 999),
  tuningProfiles: (r) => str(r.name) && Array.isArray(r.strings) && r.strings.length <= 12 && r.strings.every((m) => num(m, 0, 127)),
  blobs: (r) => str(r.name) && str(r.data) && r.mime === 'application/pdf',
};
export function validateBackup(data) {
  if (data?.format !== 'zenesz-backup' || data.version !== 1) throw new Error(t('Ez nem Cadenzia mentésfájl.'));
  for (const store of STORES) {
    const rows = data.stores?.[store];
    if (!Array.isArray(rows) || !rows.every((r) => r && str(r.id) && str(r.updatedAt) && RULES[store](r))) {
      throw new Error(t('Hibás adat a mentésben: {s}. Semmi sem változott.', { s: store }));
    }
  }
  return data;
}

// csak az ismert, érvényes beállítások töltődnek vissza
export function cleanSettings({ tuner: t, metronome: m } = {}) {
  const out = {};
  if (t && num(t.a4, 415, 466) && ['C', 'Bb', 'Eb', 'F'].includes(t.transposition) && str(t.profileId)) {
    out.tuner = { a4: t.a4, transposition: t.transposition, profileId: t.profileId };
  }
  if (m && num(m.bpm, 30, 300) && meters.includes(m.meter) && ['click', 'wood', 'beep', 'hat'].includes(m.sound)
    && ['none', 'bars', 'min'].includes(m.unit) && num(m.length, 1, 999) && num(m.volume, 0, 1) && num(m.master, 0, 1)) {
    const { bpm, meter, sound, unit, length, volume, master } = m;
    out.metronome = { bpm, meter, sound, unit, length, volume, master, accent: m.accent !== false };
  }
  return out;
}
