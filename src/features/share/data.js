import { createRecord } from '../../db/schema.js';
import { read } from '../setlist/library.js';
import { toBase64, fromBase64 } from './bytes.js';

// request: { songIds: [], lists: [{ name, items: [setListItem] }] }
// withPdf: a PDF-ek is kerüljenek bele (csak fájlba fér el)
export async function buildPayload(store, { songIds = [], lists = [] }, { withPdf = false } = {}) {
  const [songs, versions, blobs] = await Promise.all(['songs', 'chartVersions', 'blobs'].map((n) => read(store, n)));
  const wanted = [...new Set([...songIds, ...lists.flatMap((l) => l.items.map((i) => i.songId))])]
    .map((id) => songs.find((s) => s.id === id)).filter(Boolean);
  let skippedPdf = 0;
  const chartIds = [];
  const out = [];
  for (const song of wanted) {
    const charts = [], ids = [];
    for (const v of versions.filter((x) => x.songId === song.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
      if (v.format !== 'pdf') charts.push({ format: v.format, label: v.label, content: v.content });
      else {
        const file = blobs.find((b) => b.id === v.blobId);
        if (!withPdf || !file?.blob) { skippedPdf++; continue; }
        charts.push({ format: 'pdf', label: v.label, name: file.name, text: v.text ?? '', pdf: await toBase64(file.blob) });
      }
      ids.push(v.id);
    }
    chartIds.push(ids);
    out.push({ title: song.title, bpm: song.bpm, meter: song.meter, accent: song.accent !== false, charts });
  }
  const position = new Map(wanted.map((s, i) => [s.id, i]));
  return {
    skippedPdf,
    payload: {
      zenesz: 1, songs: out,
      lists: lists.map((l) => ({
        name: l.name,
        items: l.items.filter((i) => position.has(i.songId)).map((i) => {
          const s = position.get(i.songId), chart = chartIds[s].indexOf(i.chartVersionId);
          return { s, bpm: i.bpm, meter: i.meter, accent: i.accent !== false, unit: i.duration.unit, value: i.duration.value,
            ...(chart >= 0 && { chart }) };
        }),
      })),
    },
  };
}

// ellenőrzött megosztásból új rekordok (mindig új azonosítókkal, a meglévőket nem írja felül)
export function toRecords({ songs, lists }, ctx) {
  const result = { songs: [], chartVersions: [], setLists: [], setListItems: [], blobs: [] };
  const charts = songs.map((s) => {
    const song = createRecord({ title: s.title, bpm: s.bpm, meter: s.meter, accent: s.accent }, ctx);
    result.songs.push(song);
    return s.charts.map((c) => {
      let extra = { content: c.content, blobId: null };
      if (c.format === 'pdf') {
        const bytes = fromBase64(c.pdf);
        if (new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-') throw new Error('nem PDF');
        const blob = createRecord({ name: c.name, mime: 'application/pdf', blob: new Blob([bytes], { type: 'application/pdf' }) }, ctx);
        result.blobs.push(blob);
        extra = { content: '', blobId: blob.id, text: c.text };
      }
      const version = createRecord({ songId: song.id, format: c.format, label: c.label, ...extra }, ctx);
      result.chartVersions.push(version);
      return version.id;
    });
  });
  for (const l of lists) {
    const list = createRecord({ name: l.name }, ctx);
    result.setLists.push(list);
    l.items.forEach((i, position) => result.setListItems.push(createRecord({
      setListId: list.id, songId: result.songs[i.s].id, chartVersionId: i.chart === null ? null : charts[i.s][i.chart],
      position: position + 1, bpm: i.bpm, meter: i.meter, accent: i.accent, duration: { unit: i.unit, value: i.value },
    }, ctx)));
  }
  return result;
}

export function saveRecords(db, records) {
  const stores = ['songs', 'chartVersions', 'setLists', 'setListItems', 'blobs'];
  return new Promise((res, rej) => {
    const tx = db.transaction(stores, 'readwrite');
    tx.oncomplete = res;
    tx.onabort = () => rej(tx.error);
    for (const store of stores) for (const row of records[store]) tx.objectStore(store).add(row);
  });
}
