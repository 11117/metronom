import { t, lang } from '../i18n.js';
import { ImportAdapter } from '../core/adapters.js';
import { createRecord, list } from '../db/schema.js';
import { parseChordPro } from '../features/charts/chordpro.js';
import { extractText } from '../features/charts/pdf.js';
import { METERS } from '../audio/meter.js';
import { validate } from '../features/share/codec.js';
import { toRecords, saveRecords } from '../features/share/data.js';

const empty = () => ({ songs: [], chartVersions: [], setLists: [], setListItems: [], blobs: [], warnings: [] });
const baseName = (file) => file.name.replace(/\.[^.]+$/, '');

function addSong(result, ctx, { title, bpm, meter, format, content = '', blobId = null }) {
  const song = createRecord({ title: String(title).slice(0, 100),
    bpm: Math.min(300, Math.max(30, Math.round(Number(bpm)) || 100)), meter: Object.hasOwn(METERS, meter) ? meter : '4/4' }, ctx);
  result.songs.push(song);
  result.chartVersions.push(createRecord({ songId: song.id, format, label: t('Importált'), content, blobId }, ctx));
}

class Base extends ImportAdapter {
  constructor(ctx, pattern) { super(); this.ctx = ctx; this.pattern = pattern; }
  canHandle(file) { return this.pattern.test(file.name); }
}
class ChordProImporter extends Base {
  async parse(file) {
    const result = empty();
    const content = await file.text();
    const meta = Object.fromEntries(parseChordPro(content).filter((r) => r.type === 'directive').map((r) => [r.name, r.value]));
    addSong(result, this.ctx, { title: meta.title ?? meta.t ?? baseName(file), bpm: meta.tempo, meter: meta.time, format: 'chordpro', content });
    return result;
  }
}
// Saját, egyszerű tervformátum: { name, songs: [{ title, bpm, meter, chordpro }] }
class PlanJsonImporter extends Base {
  async parse(file) {
    const plan = JSON.parse(await file.text());
    if (plan?.zenesz) return { ...empty(), shared: toRecords(validate(plan), this.ctx) };
    if (typeof plan?.name !== 'string' || !Array.isArray(plan.songs) || !plan.songs.every((s) => typeof s?.title === 'string')) {
      throw new Error(t('ismeretlen JSON szerkezet'));
    }
    const result = empty();
    for (const s of plan.songs) addSong(result, this.ctx, { ...s, format: 'chordpro', content: String(s.chordpro ?? '') });
    result.setLists.push(createRecord({ name: plan.name.slice(0, 60) }, this.ctx));
    return result;
  }
}
class PdfImporter extends Base {
  async parse(file) {
    if (await file.slice(0, 5).text() !== '%PDF-') throw new Error(t('nem PDF'));
    const result = empty();
    const blob = createRecord({ name: file.name, mime: 'application/pdf', blob: file.slice(0, file.size, 'application/pdf') }, this.ctx);
    result.blobs.push(blob);
    addSong(result, this.ctx, { title: baseName(file), format: 'pdf', blobId: blob.id });
    // a hibás vagy jelszavas PDF is bekerül, csak a tartalma nem lesz kereshető
    result.chartVersions[0].text = await extractText(blob.blob).catch(() => '');
    return result;
  }
}

// options.listId: meglévő set list; null: nem kerül listába; hiányzik: új lista készül
export async function importFiles(db, ctx, files, { listId } = {}) {
  const adapters = [new ChordProImporter(ctx, /\.(cho|crd|chopro|chordpro|pro|txt)$/i), new PlanJsonImporter(ctx, /\.json$/i), new PdfImporter(ctx, /\.pdf$/i)];
  const total = empty();
  const shared = [];
  for (const file of [...files].sort((a, b) => a.name.localeCompare(b.name, 'hu', { numeric: true }))) {
    try {
      const adapter = adapters.find((a) => a.canHandle(file));
      if (!adapter) throw new Error(t('nem támogatott fájltípus'));
      if (file.size > 20e6) throw new Error(t('20 MB-nál nagyobb'));
      const part = await adapter.parse(file);
      if (part.shared) { // megosztásfájl: a saját listáival és beállításaival együtt kerül be
        await saveRecords(db, part.shared);
        shared.push(...part.shared.songs);
      } else for (const key of Object.keys(total)) total[key].push(...part[key]);
    } catch (e) { total.warnings.push(`${file.name}: ${e.message}`); }
  }
  if (!total.songs.length) return { ...total, songs: shared };
  let target = listId, last = 0;
  if (listId === undefined || (listId === null && total.setLists.length)) { // a terv JSON saját listát hoz
    total.setLists = [total.setLists[0] ?? createRecord({ name: `${t('Import')} ${new Date().toLocaleDateString(lang)}` }, ctx)];
    target = total.setLists[0].id;
  } else {
    total.setLists = [];
    if (target) last = Math.max(0, ...(await list(db, 'setListItems', ctx.workspaceId)).filter((i) => i.setListId === target).map((i) => i.position));
  }
  if (target) total.setListItems = total.songs.map((song, i) => createRecord({ setListId: target, songId: song.id, chartVersionId: null,
    position: last + i + 1, bpm: song.bpm, meter: song.meter, duration: { unit: 'none', value: 4 } }, ctx));
  await saveRecords(db, total);
  total.songs.push(...shared);
  return total;
}
