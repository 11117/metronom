import { withIcon } from '../../ui/icons.js';
import { t, noteLabel } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { createRecord, save, softDelete, list } from '../../db/schema.js';
import { LETTERS, parseStaff, renderStaff } from './staff.js';
import { renderChart } from './render.js';
import { openViewer } from '../viewer/viewer.js';
import { songFields } from './tempo.js';
import { updateSong, deleteSongs, createList } from '../setlist/library.js';
import { createSelection } from '../select/select.js';
import { openShare } from '../share/dialog.js';
import { importControl } from '../../import/control.js';

const FORMATS = { text: t('Szöveg'), chordpro: t('Akkordkotta'), pdf: 'PDF', staff: t('5 vonalas kotta') };
const button = (textContent, onclick, className = 'btn') => withIcon(el('button', { type: 'button', className, textContent, onclick }));
const field = (text, control) => el('label', { className: 'field' }, el('span', { textContent: text }), control);
const select = (entries) => el('select', {}, ...entries.map(([value, textContent]) => el('option', { value, textContent })));

export function createChartsView(app, songId) {
  const root = el('div');
  const selection = createSelection();
  const status = el('p', { role: 'status' });
  let store, song, songs = [], versions = [], current = null, timer = 0, queue = Promise.resolve(), alive = true, detailsOpen = false, importer = null; // megmarad újrarajzoláskor, hogy az üzenet látszódjon
  const fail = () => { status.textContent = t('A mentés vagy betöltés nem sikerült.'); };
  const create = (name, data) => save(store.db, name, createRecord(data, store.ctx));

  // automatikus mentés; a sorba állítás megőrzi a sorrendet
  function flush() {
    if (!timer) return queue;
    clearTimeout(timer);
    timer = 0;
    const record = current;
    queue = queue.then(async () => {
      const { rev, updatedAt } = await save(store.db, 'chartVersions', record);
      Object.assign(record, { rev, updatedAt });
      status.textContent = t('Mentve.');
    }).catch(fail);
    return queue;
  }
  function change(changes) {
    Object.assign(current, changes);
    status.textContent = t('Mentés…');
    clearTimeout(timer);
    timer = setTimeout(flush, 300);
  }

  function staffEditor() {
    const data = parseStaff(current.content);
    let selected = data.notes.length - 1;
    const page = el('div', { className: 'glass paper' });
    const clef = select([['treble', t('G-kulcs')], ['bass', t('F-kulcs')]]);
    const meter = select(['2/4', '3/4', '4/4', '5/4', '6/8', '7/8'].map((m) => [m, m]));
    const octave = select([1, 2, 3, 4, 5, 6].map((o) => [String(o), String(o)]));
    const dur = select([['1', t('Egész')], ['2', t('Fél')], ['4', t('Negyed')], ['8', t('Nyolcad')]]);
    const acc = select([['', t('Nincs')], ['♯', t('♯ kereszt')], ['♭', t('♭ bé')], ['♮', t('♮ feloldó')]]);
    clef.value = data.clef; meter.value = data.meter; octave.value = data.clef === 'bass' ? '3' : '4'; dur.value = '4';

    const draw = () => page.replaceChildren(renderStaff(data, selected, (i) => { selected = i; draw(); }));
    const commit = () => { change({ content: JSON.stringify(data) }); flush(); draw(); };
    const add = (letter) => {
      data.notes.splice(++selected, 0, { pitch: letter && letter + octave.value, acc: letter ? acc.value : '', dur: Number(dur.value) });
      acc.value = '';
      commit();
    };
    clef.onchange = () => { data.clef = clef.value; octave.value = data.clef === 'bass' ? '3' : '4'; commit(); };
    meter.onchange = () => { data.meter = meter.value; commit(); };
    draw();
    return el('div', {}, page,
      el('div', { className: 'chips' }, ...LETTERS.map((l) => button(noteLabel(l), () => add(l), 'chip')),
        button(t('Szünet'), () => add(null), 'chip'),
        button(t('Törlés'), () => { if (selected >= 0) { data.notes.splice(selected, 1); selected = Math.min(Math.max(0, selected), data.notes.length - 1); commit(); } }, 'chip')),
      el('div', { className: 'grid' }, field(t('Hossz'), dur), field(t('Oktáv'), octave), field(t('Módosítójel'), acc), field(t('Kulcs'), clef), field(t('Ütemmutató'), meter)));
  }

  function textEditor() {
    const area = el('textarea', { value: current.content, rows: 10, spellcheck: false });
    const preview = el('div', { className: 'glass paper' });
    const draw = () => preview.replaceChildren(renderChart(current));
    area.oninput = () => { change({ content: area.value }); draw(); };
    draw();
    const hint = current.format === 'chordpro' ? t('Akkord szögletes zárójelben: [C]Első [G]sor') : t('Dalszöveg vagy jegyzet');
    return el('div', {}, field(hint, area), preview);
  }

  function songList() {
    const title = el('input', { maxLength: 100, required: true });
    const form = el('form', { className: 'panel glass' }, field(t('Új dal címe'), title), withIcon(el('button', { className: 'btn', textContent: t('Dal létrehozása') })));
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!title.value.trim()) return;
      try { location.hash = `#/charts/${(await create('songs', { title: title.value.trim() })).id}`; } catch { fail(); }
    };
    selection.reset(songs.map((s) => s.id), {
      remove: async (ids) => { await deleteSongs(store, ids); await loadAll(); },
      createList: async (name, ids) => { location.hash = `#/setlists/${(await createList(store, name, ids.map((songId) => ({ songId })))).id}`; },
      share: (ids) => openShare(store, { songIds: ids }),
    });
    root.replaceChildren(el('h1', { textContent: t('Kották') }), selection.bar,
      ...songs.map((s) => el('div', { className: 'pick glass' }, selection.box(s.id, s.title),
        el('a', { className: 'row', href: `#/charts/${s.id}`, textContent: s.title }))),
      el('div', { className: 'panel glass' }, importer ??= importControl(store, null, () => loadAll().catch(fail))), form, status);
  }

  function songPage() {
    const open = async (version) => { await flush(); current = version; status.textContent = ''; songPage(); };
    const format = select(Object.entries(FORMATS).filter(([key]) => key !== 'pdf'));
    const addVersion = async () => {
      try {
        const version = await create('chartVersions', { songId, format: format.value, label: `${FORMATS[format.value]} ${versions.length + 1}`, content: '', blobId: null });
        versions.push(version);
        await open(version);
      } catch { fail(); }
    };
    const heading = el('h1', { textContent: song.title });
    const edit = async (changes) => {
      try {
        const saved = await updateSong(store, songId, changes);
        if (saved) { song = saved; heading.textContent = saved.title; status.textContent = t('Mentve.'); }
      } catch { fail(); }
    };
    const details = el('details', { className: 'panel glass', open: detailsOpen }, withIcon(el('summary', { textContent: t('Cím, tempó, ütem szerkesztése') })),
      songFields(song, edit), el('p', { textContent: t('A tempó és az ütem a set listekben is frissül.') }));
    details.ontoggle = () => { detailsOpen = details.open; };
    const parts = [withIcon(el('a', { href: '#/charts', textContent: t('Összes dal') })), heading, details,
      el('div', { className: 'chips' }, ...versions.map((v) => {
        const chip = button(v.label, () => open(v), 'chip');
        chip.ariaPressed = String(v === current);
        return chip;
      }))];
    if (current) {
      const label = el('input', { value: current.label, maxLength: 60, onchange: () => change({ label: label.value.trim() || FORMATS[current.format] }) });
      const remove = button(t('Verzió törlése'), async () => {
        if (remove.textContent !== t('Biztosan törlöd?')) { remove.textContent = t('Biztosan törlöd?'); return; }
        try {
          await flush();
          await softDelete(store.db, 'chartVersions', current);
          versions = versions.filter((v) => v !== current);
          await open(versions[0] ?? null);
        } catch { fail(); }
      }, 'btn ghost');
      parts.push(button(t('Megnyitás nagyban / jegyzetelés'), async () => {
        await flush();
        openViewer(store, { songId, versionId: current.id, onClose: () => loadAll().catch(fail) }).catch(fail);
      }), field(t('Verzió neve'), label), current.format === 'staff' ? staffEditor() : current.format === 'pdf' ? renderChart(current) : textEditor(), status, remove);
    } else parts.push(el('p', { textContent: t('Még nincs verzió. Válassz típust, és hozd létre az elsőt.') }), status);
    parts.push(el('div', { className: 'panel glass' }, field(t('Új verzió típusa'), format), button(t('Verzió hozzáadása'), addVersion)));
    const removeSong = button(t('Dal törlése'), async () => {
      if (removeSong.textContent !== t('Biztosan törlöd?')) { removeSong.textContent = t('Biztosan törlöd?'); return; }
      try {
        await flush();
        await deleteSongs(store, [songId]);
        location.hash = '#/charts';
      } catch { fail(); }
    }, 'btn ghost');
    parts.push(el('p', { textContent: t('A dal törlése a set listekből is eltávolítja.') }), removeSong);
    root.replaceChildren(...parts);
  }

  async function loadAll() {
    await flush();
    const read = (name) => list(store.db, name, store.ctx.workspaceId);
    songs = (await read('songs')).sort((a, b) => a.title.localeCompare(b.title, 'hu'));
    song = songs.find((s) => s.id === songId);
    if (song) versions = (await read('chartVersions')).filter((v) => v.songId === songId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    current = versions.find((v) => v.id === current?.id) ?? versions[0] ?? null;
    if (alive) song ? songPage() : songList();
  }
  app.dbReady.then((ready) => { store = ready; return loadAll(); }).catch(fail);

  addEventListener('pagehide', flush);
  return { nodes: [root], leave() { alive = false; removeEventListener('pagehide', flush); flush(); } };
}
