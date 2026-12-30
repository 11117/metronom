import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { createRecord, save, softDelete, list } from '../../db/schema.js';
import * as metronome from '../../audio/metronome.js';
import { METERS } from '../../audio/meter.js';
import { setMasterVolume, getMasterVolume } from '../../audio/output.js';
import { saveMaster } from '../metronome/store.js';
import { totalLabel } from './model.js';
import { openViewer } from '../viewer/viewer.js';

const positions = new Map(); // listánként az aktuális dal
const button = (textContent, onclick, className = 'btn') => el('button', { type: 'button', className, textContent, onclick });
const field = (text, control) => el('label', { className: 'field' }, el('span', { textContent: text }), control);
const panel = (...children) => el('div', { className: 'panel glass' }, ...children);
const option = (value, textContent) => el('option', { value, textContent });
const units = { none: t('folyamatos'), bars: t('ütem'), min: t('perc') };

export function createSetListView(app, listId) {
  const root = el('div');
  const message = el('p', { role: 'status' });
  let store, lists = [], items = [], songs = [], alive = true, keys = null, unsubscribe = null;

  const fail = () => { message.textContent = t('A művelet nem sikerült (helyi adattár).'); };
  const load = async () => {
    const read = (name) => list(store.db, name, store.ctx.workspaceId);
    [lists, items, songs] = await Promise.all([read('setLists'), read('setListItems'), read('songs')]);
    items = items.filter((i) => i.setListId === listId).sort((a, b) => a.position - b.position);
  };
  const refresh = () => load().then(() => alive && draw()).catch(fail);

  function overview() {
    const name = el('input', { placeholder: t('pl. Vasárnapi alkalom'), maxLength: 60, required: true });
    const form = el('form', { className: 'panel glass' }, field(t('Új set list neve'), name), el('button', { className: 'btn', textContent: t('Létrehozás') }));
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!name.value.trim()) return;
      try {
        const record = await save(store.db, 'setLists', createRecord({ name: name.value.trim() }, store.ctx));
        location.hash = `#/setlists/${record.id}`;
      } catch { fail(); }
    };
    root.replaceChildren(el('h1', { textContent: t('Set listek') }),
      ...lists.map((l) => el('a', { className: 'row glass', href: `#/setlists/${l.id}`, textContent: l.name })),
      form, message);
  }

  function detail(current) {
    let index = Math.min(positions.get(listId) ?? 0, Math.max(0, items.length - 1));
    const title = el('div', { className: 'now' });
    const info = el('p');
    const beat = el('p', { role: 'status' });
    const play = button('', () => (metronome.isRunning() ? metronome.stop() : cue(true)), 'btn wide');
    const volume = el('input', { type: 'range', min: 0, max: 100, value: Math.round(getMasterVolume() * 100) });
    volume.oninput = () => { setMasterVolume(volume.value / 100); saveMaster(store.db).catch(fail); };
    const rows = el('ol', { className: 'songs' });

    const songTitle = (item) => songs.find((s) => s.id === item.songId)?.title ?? t('(törölt dal)');
    const describe = ({ bpm, meter, duration: d }) => `${bpm} BPM, ${meter}, ${d.unit === 'none' ? units.none : `${d.value} ${units[d.unit]}`}`;

    function cue(andStart) {
      const item = items[index];
      if (!item) return;
      metronome.stop();
      metronome.configure({ bpm: item.bpm, meter: item.meter, unit: item.duration.unit, length: item.duration.value });
      if (andStart) metronome.start();
    }
    function go(step) {
      const next = Math.min(items.length - 1, Math.max(0, index + step));
      if (next === index) return;
      const running = metronome.isRunning();
      index = next;
      positions.set(listId, index);
      cue(running);
      show();
    }
    const openSheet = () => openViewer(store, items.map((i) => ({ title: songTitle(i), songId: i.songId, versionId: i.chartVersionId })), index, {
      onStep: go,
      onVersion: (i, chartVersionId) => save(store.db, 'setListItems', { ...items[i], chartVersionId })
        .then((saved) => { items[i] = saved; }, fail),
    }).catch(fail);
    const sheetButton = button(t('Kotta megnyitása'), openSheet, 'btn wide');
    function show() {
      const item = items[index];
      title.textContent = item ? songTitle(item) : t('Még nincs dal');
      info.textContent = item ? `${index + 1}/${items.length}: ${describe(item)}` : t('Adj hozzá egyet lent.');
      play.textContent = metronome.isRunning() ? t('Metronóm leállítása') : t('Metronóm indítása');
      play.disabled = !item;
      sheetButton.disabled = !item;
      [...rows.children].forEach((row, i) => row.classList.toggle('current', i === index));
    }
    async function move(i, step) {
      const a = items[i], b = items[i + step];
      if (!b) return;
      try {
        await save(store.db, 'setListItems', { ...a, position: b.position });
        await save(store.db, 'setListItems', { ...b, position: a.position });
        if (index === i) positions.set(listId, i + step);
        else if (index === i + step) positions.set(listId, i);
      } catch { fail(); }
      refresh();
    }
    rows.append(...items.map((item, i) => el('li', { className: 'glass' },
      button(songTitle(item), () => go(i - index), 'link'), el('small', { textContent: describe(item) }),
      el('span', {},
        button('↑', () => move(i, -1), 'chip'), button('↓', () => move(i, 1), 'chip'),
        button('✕', () => softDelete(store.db, 'setListItems', item).then(() => {
          if (i < index) positions.set(listId, index - 1);
          refresh();
        }, fail), 'chip')))));
    rows.querySelectorAll('.chip').forEach((b) => { b.ariaLabel = { '↑': t('Feljebb'), '↓': t('Lejjebb'), '✕': t('Eltávolítás') }[b.textContent]; });

    const existing = el('select', {}, option('', t('Új dal')), ...songs.map((s) => option(s.id, s.title)));
    const name = el('input', { maxLength: 100 });
    const bpm = el('input', { type: 'number', min: 30, max: 300, value: 100, required: true });
    const meter = el('select', {}, ...Object.keys(METERS).map((m) => option(m, m)));
    meter.value = '4/4';
    const unit = el('select', {}, option('none', t('Folyamatos')), option('bars', t('Ütem')), option('min', t('Perc')));
    const value = el('input', { type: 'number', min: 1, max: 999, value: 4, required: true });
    existing.onchange = () => {
      const song = songs.find((s) => s.id === existing.value);
      name.disabled = Boolean(song);
      if (song) { name.value = song.title; bpm.value = song.bpm ?? 100; meter.value = song.meter ?? '4/4'; } else name.value = '';
    };
    const form = el('form', {}, field(t('Dal'), existing), field(t('Cím'), name), field(t('Tempó (BPM)'), bpm),
      field(t('Ütemmutató'), meter), field(t('Időtartam'), unit), field(t('Hossz (ütem vagy perc)'), value),
      el('button', { className: 'btn', textContent: t('Hozzáadás') }));
    form.onsubmit = async (e) => {
      e.preventDefault();
      try {
        let songId = existing.value;
        if (!songId) {
          if (!name.value.trim()) { message.textContent = t('Adj címet a dalnak.'); return; }
          songId = (await save(store.db, 'songs', createRecord({ title: name.value.trim(), bpm: Number(bpm.value), meter: meter.value }, store.ctx))).id;
        }
        await save(store.db, 'setListItems', createRecord({
          setListId: listId, songId, chartVersionId: null, position: (items.at(-1)?.position ?? 0) + 1,
          bpm: Number(bpm.value), meter: meter.value, duration: { unit: unit.value, value: Number(value.value) },
        }, store.ctx));
        message.textContent = t('Hozzáadva.');
        refresh();
      } catch { fail(); }
    };
    const removeList = button(t('Set list törlése'), async () => {
      if (removeList.textContent !== t('Biztosan törlöd?')) { removeList.textContent = t('Biztosan törlöd?'); return; }
      try {
        for (const item of items) await softDelete(store.db, 'setListItems', item);
        await softDelete(store.db, 'setLists', current);
        location.hash = '#/setlists';
      } catch { fail(); }
    }, 'btn ghost');

    unsubscribe?.();
    unsubscribe = metronome.subscribe((e) => {
      beat.textContent = e.type === 'beat' ? t('{n}. ütem, {b}. ütés', { n: e.bar + 1, b: e.beat + 1 }) : '';
      if (e.type !== 'beat') play.textContent = metronome.isRunning() ? t('Metronóm leállítása') : t('Metronóm indítása');
    });
    if (keys) removeEventListener('keydown', keys);
    keys = (e) => { // lábpedálok / lapozók is ezeket küldik
      if (document.querySelector('dialog[open]') || e.target.closest('input, select, textarea')) return;
      const step = { ArrowLeft: -1, PageUp: -1, ArrowRight: 1, PageDown: 1 }[e.key];
      if (step) { e.preventDefault(); go(step); }
    };
    addEventListener('keydown', keys);

    root.replaceChildren(
      el('a', { href: '#/setlists', textContent: t('Összes set list') }),
      el('h1', { textContent: current.name }), el('p', { textContent: totalLabel(items) }),
      el('div', { className: 'split' }, el('div', {}, el('div', { className: 'panel glass dial' }, title, info, beat,
        el('div', { className: 'stepper' }, button(t('Előző'), () => go(-1), 'btn grow'), button(t('Következő'), () => go(1), 'btn grow')),
        sheetButton, play, field(t('Főhangerő'), volume))), el('div', {},
      rows, message, el('details', { className: 'panel glass', open: items.length === 0 }, el('summary', { textContent: t('Dal hozzáadása') }), form),
      removeList)));
    show();
  }

  function draw() {
    const current = lists.find((l) => l.id === listId);
    if (current) detail(current); else overview();
  }

  app.dbReady.then((ready) => { store = ready; return refresh(); }).catch(fail);
  return {
    nodes: [root],
    leave() { alive = false; unsubscribe?.(); if (keys) removeEventListener('keydown', keys); },
  };
}
