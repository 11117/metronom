import { el } from '../../ui/dom.js';
import { createRecord, save, softDelete, list } from '../../db/schema.js';
import { LETTERS, parseStaff, renderStaff } from './staff.js';
import { renderChart } from './render.js';
import { openViewer } from '../viewer/viewer.js';

const FORMATS = { text: 'Szöveg', chordpro: 'Akkordkotta', pdf: 'PDF', staff: '5 vonalas kotta' };
const button = (textContent, onclick, className = 'btn') => el('button', { type: 'button', className, textContent, onclick });
const field = (text, control) => el('label', { className: 'field' }, el('span', { textContent: text }), control);
const select = (entries) => el('select', {}, ...entries.map(([value, textContent]) => el('option', { value, textContent })));

export function createChartsView(app, songId) {
  const root = el('div');
  const status = el('p', { role: 'status' });
  let store, song, songs = [], versions = [], current = null, timer = 0, queue = Promise.resolve(), alive = true;
  const fail = () => { status.textContent = 'A mentés vagy betöltés nem sikerült.'; };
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
      status.textContent = 'Mentve.';
    }).catch(fail);
    return queue;
  }
  function change(changes) {
    Object.assign(current, changes);
    status.textContent = 'Mentés…';
    clearTimeout(timer);
    timer = setTimeout(flush, 300);
  }

  function staffEditor() {
    const data = parseStaff(current.content);
    let selected = data.notes.length - 1;
    const page = el('div', { className: 'glass paper' });
    const clef = select([['treble', 'G-kulcs'], ['bass', 'F-kulcs']]);
    const meter = select(['2/4', '3/4', '4/4', '5/4', '6/8', '7/8'].map((m) => [m, m]));
    const octave = select([1, 2, 3, 4, 5, 6].map((o) => [String(o), String(o)]));
    const dur = select([['1', 'Egész'], ['2', 'Fél'], ['4', 'Negyed'], ['8', 'Nyolcad']]);
    const acc = select([['', 'Nincs'], ['♯', '♯ kereszt'], ['♭', '♭ bé'], ['♮', '♮ feloldó']]);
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
      el('div', { className: 'chips' }, ...LETTERS.map((l) => button(l, () => add(l), 'chip')),
        button('Szünet', () => add(null), 'chip'),
        button('Törlés', () => { if (selected >= 0) { data.notes.splice(selected, 1); selected = Math.min(Math.max(0, selected), data.notes.length - 1); commit(); } }, 'chip')),
      el('div', { className: 'grid' }, field('Hossz', dur), field('Oktáv', octave), field('Módosítójel', acc), field('Kulcs', clef), field('Ütemmutató', meter)));
  }

  function textEditor() {
    const area = el('textarea', { value: current.content, rows: 10, spellcheck: false });
    const preview = el('div', { className: 'glass paper' });
    const draw = () => preview.replaceChildren(renderChart(current));
    area.oninput = () => { change({ content: area.value }); draw(); };
    draw();
    const hint = current.format === 'chordpro' ? 'Akkord szögletes zárójelben: [C]Első [G]sor' : 'Dalszöveg vagy jegyzet';
    return el('div', {}, field(hint, area), preview);
  }

  function songList() {
    const title = el('input', { maxLength: 100, required: true });
    const form = el('form', { className: 'panel glass' }, field('Új dal címe', title), el('button', { className: 'btn', textContent: 'Dal létrehozása' }));
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!title.value.trim()) return;
      try { location.hash = `#/charts/${(await create('songs', { title: title.value.trim() })).id}`; } catch { fail(); }
    };
    root.replaceChildren(el('h1', { textContent: 'Kották' }),
      ...songs.map((s) => el('a', { className: 'row glass', href: `#/charts/${s.id}`, textContent: s.title })), form, status);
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
    const parts = [el('a', { href: '#/charts', textContent: 'Összes dal' }), el('h1', { textContent: song.title }),
      el('div', { className: 'chips' }, ...versions.map((v) => {
        const chip = button(v.label, () => open(v), 'chip');
        chip.ariaPressed = String(v === current);
        return chip;
      }))];
    if (current) {
      const label = el('input', { value: current.label, maxLength: 60, onchange: () => change({ label: label.value.trim() || FORMATS[current.format] }) });
      const remove = button('Verzió törlése', async () => {
        if (remove.textContent !== 'Biztosan törlöd?') { remove.textContent = 'Biztosan törlöd?'; return; }
        try {
          await flush();
          await softDelete(store.db, 'chartVersions', current);
          versions = versions.filter((v) => v !== current);
          await open(versions[0] ?? null);
        } catch { fail(); }
      }, 'btn ghost');
      parts.push(button('Megnyitás nagyban / jegyzetelés', async () => {
        await flush();
        openViewer(store, [{ title: song.title, songId, versionId: current.id }]).catch(fail);
      }), field('Verzió neve', label), current.format === 'staff' ? staffEditor() : current.format === 'pdf' ? renderChart(current) : textEditor(), status, remove);
    } else parts.push(el('p', { textContent: 'Még nincs verzió. Válassz típust, és hozd létre az elsőt.' }), status);
    parts.push(el('div', { className: 'panel glass' }, field('Új verzió típusa', format), button('Verzió hozzáadása', addVersion)));
    const removeSong = button('Dal törlése', async () => {
      if (removeSong.textContent !== 'Biztosan törlöd?') { removeSong.textContent = 'Biztosan törlöd?'; return; }
      try {
        await flush();
        const read = (name) => list(store.db, name, store.ctx.workspaceId);
        const ids = new Set(versions.map((v) => v.id));
        const linked = [
          ...(await read('annotations')).filter((a) => ids.has(a.chartVersionId)).map((r) => ['annotations', r]),
          ...(await read('setListItems')).filter((i) => i.songId === songId).map((r) => ['setListItems', r]),
          ...versions.map((r) => ['chartVersions', r]),
          ['songs', song],
        ];
        for (const [name, record] of linked) await softDelete(store.db, name, record);
        location.hash = '#/charts';
      } catch { fail(); }
    }, 'btn ghost');
    parts.push(el('p', { textContent: 'A dal törlése a set listekből is eltávolítja.' }), removeSong);
    root.replaceChildren(...parts);
  }

  app.dbReady.then(async (ready) => {
    store = ready;
    const read = (name) => list(store.db, name, store.ctx.workspaceId);
    songs = (await read('songs')).sort((a, b) => a.title.localeCompare(b.title, 'hu'));
    song = songs.find((s) => s.id === songId);
    if (song) versions = (await read('chartVersions')).filter((v) => v.songId === songId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    current = versions[0] ?? null;
    if (alive) song ? songPage() : songList();
  }).catch(fail);

  addEventListener('pagehide', flush);
  return { nodes: [root], leave() { alive = false; removeEventListener('pagehide', flush); flush(); } };
}
