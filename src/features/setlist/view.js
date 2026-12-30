import { setLabel, withIcon } from '../../ui/icons.js';
import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { createRecord, save, softDelete, list } from '../../db/schema.js';
import * as metronome from '../../audio/metronome.js';
import { setMasterVolume, getMasterVolume } from '../../audio/output.js';
import { saveMaster } from '../metronome/store.js';
import { totalLabel } from './model.js';
import { openViewer } from '../viewer/viewer.js';
import { createSongPicker } from './picker.js';
import { listItems, swapItems, removeItem, deleteLists, createList, read as readAll } from './library.js';
import { createSelection } from '../select/select.js';
import { openShare, receivePanel } from '../share/dialog.js';

const positions = new Map(); // listánként az aktuális dal
const button = (textContent, onclick, className = 'btn') => withIcon(el('button', { type: 'button', className, textContent, onclick }));
const field = (text, control) => el('label', { className: 'field' }, el('span', { textContent: text }), control);
const panel = (...children) => el('div', { className: 'panel glass' }, ...children);
const units = { none: t('folyamatos'), bars: t('ütem'), min: t('perc') };

export function createSetListView(app, listId) {
  const root = el('div');
  const selection = createSelection();
  const message = el('p', { role: 'status' });
  let store, lists = [], items = [], songs = [], alive = true, keys = null, unsubscribe = null;
  let adding = null, picker = null; // a hozzáadó panel nyitva marad újrarajzoláskor

  const fail = () => { message.textContent = t('A művelet nem sikerült (helyi adattár).'); };
  const load = async () => {
    const read = (name) => list(store.db, name, store.ctx.workspaceId);
    [lists, items, songs] = await Promise.all([read('setLists'), listItems(store, listId), read('songs')]);
  };
  const refresh = () => load().then(() => alive && draw()).catch(fail);

  function overview() {
    const name = el('input', { placeholder: t('pl. Vasárnapi alkalom'), maxLength: 60, required: true });
    const form = el('form', { className: 'panel glass' }, field(t('Új set list neve'), name), withIcon(el('button', { className: 'btn', textContent: t('Létrehozás') })));
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!name.value.trim()) return;
      try {
        const record = await save(store.db, 'setLists', createRecord({ name: name.value.trim() }, store.ctx));
        location.hash = `#/setlists/${record.id}`;
      } catch { fail(); }
    };
    // a kijelölt listák dalai, listánként sorrendben
    const contents = async (ids) => {
      const all = (await readAll(store, 'setListItems')).sort((a, b) => a.position - b.position);
      return ids.map((id) => ({ name: lists.find((l) => l.id === id).name, items: all.filter((i) => i.setListId === id) }));
    };
    selection.reset(lists.map((l) => l.id), {
      remove: async (ids) => { await deleteLists(store, ids); await refresh(); },
      createList: async (newName, ids) => {
        const entries = (await contents(ids)).flatMap((l) => l.items);
        location.hash = `#/setlists/${(await createList(store, newName, entries)).id}`;
      },
      share: (ids) => contents(ids).then((chosen) => openShare(store, { lists: chosen }), fail),
    });
    root.replaceChildren(el('h1', { textContent: t('Set listek') }), selection.bar,
      ...lists.map((l) => el('div', { className: 'pick' }, selection.box(l.id, l.name),
        el('a', { className: 'row glass', href: `#/setlists/${l.id}`, textContent: l.name }))),
      form, receivePanel(store), message);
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
    const playLabel = () => {
      const on = metronome.isRunning();
      setLabel(play, on ? 'stop' : 'play', on ? t('Metronóm leállítása') : t('Metronóm indítása'));
    };

    const songTitle = (item) => songs.find((s) => s.id === item.songId)?.title ?? t('(törölt dal)');
    const describe = ({ bpm, meter, duration: d }) => `${bpm} BPM, ${meter}, ${d.unit === 'none' ? units.none : `${d.value} ${units[d.unit]}`}`;

    function cue(andStart) {
      const item = items[index];
      if (!item) return;
      metronome.stop();
      metronome.configure({ bpm: item.bpm, meter: item.meter, accent: item.accent !== false, unit: item.duration.unit, length: item.duration.value });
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
    const openSheet = () => openViewer(store, { listId, index, onClose: (at) => {
      positions.set(listId, at);
      picker = null;
      refresh();
    } }).catch(fail);
    const sheetButton = button(t('Kotta megnyitása'), openSheet, 'btn wide');
    function show() {
      const item = items[index];
      title.textContent = item ? songTitle(item) : t('Még nincs dal');
      info.textContent = item ? `${index + 1}/${items.length}: ${describe(item)}` : t('Adj hozzá egyet lent.');
      playLabel();
      play.disabled = !item;
      sheetButton.disabled = !item;
      [...rows.children].forEach((row, i) => row.classList.toggle('current', i === index));
    }
    async function move(i, step) {
      const a = items[i], b = items[i + step];
      if (!b) return;
      try {
        await swapItems(store, a, b);
        if (index === i) positions.set(listId, i + step);
        else if (index === i + step) positions.set(listId, i);
      } catch { fail(); }
      refresh();
    }
    const chosenItems = (ids) => items.filter((i) => ids.includes(i.id));
    selection.reset(items.map((i) => i.id), {
      removeText: t('Eltávolítás'),
      remove: async (ids) => { for (const item of chosenItems(ids)) await removeItem(store, item); await refresh(); },
      createList: async (newName, ids) => { location.hash = `#/setlists/${(await createList(store, newName, chosenItems(ids))).id}`; },
      share: (ids) => openShare(store, { lists: [{ name: current.name, items: chosenItems(ids) }] }),
    });
    rows.append(...items.map((item, i) => el('li', { className: 'glass' },
      el('div', { className: 'pick' }, selection.box(item.id, songTitle(item)), button(songTitle(item), () => go(i - index), 'link')), el('small', { textContent: describe(item) }),
      el('span', {},
        button('↑', () => move(i, -1), 'chip'), button('↓', () => move(i, 1), 'chip'),
        button('✕', () => removeItem(store, item).then(() => {
          if (i < index) positions.set(listId, index - 1);
          refresh();
        }, fail), 'chip')))));
    rows.querySelectorAll('.chip').forEach((b) => { b.ariaLabel = { '↑': t('Feljebb'), '↓': t('Lejjebb'), '✕': t('Eltávolítás') }[b.textContent]; withIcon(b); });

    picker ??= createSongPicker(store, listId, refresh);
    const addPanel = el('details', { className: 'panel glass', open: adding ?? items.length === 0 },
      withIcon(el('summary', { textContent: t('Dal hozzáadása') })), picker);
    addPanel.ontoggle = () => { if (addPanel.isConnected) adding = addPanel.open; };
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
      if (e.type !== 'beat') playLabel();
    });
    if (keys) removeEventListener('keydown', keys);
    keys = (e) => { // lábpedálok / lapozók is ezeket küldik
      if (document.querySelector('dialog[open]') || e.target.closest('input, select, textarea')) return;
      const step = { ArrowLeft: -1, PageUp: -1, ArrowRight: 1, PageDown: 1 }[e.key];
      if (step) { e.preventDefault(); go(step); }
    };
    addEventListener('keydown', keys);

    root.replaceChildren(
      withIcon(el('a', { href: '#/setlists', textContent: t('Összes set list') })),
      el('h1', { textContent: current.name }), el('p', { textContent: totalLabel(items) }),
      el('div', { className: 'split' }, el('div', {}, el('div', { className: 'panel glass dial' }, title, info, beat,
        el('div', { className: 'stepper' }, setLabel(button('', () => go(-1), 'btn grow'), 'previous', t('Előző')),
          setLabel(button('', () => go(1), 'btn grow'), 'next', t('Következő'), true)),
        sheetButton, play, field(t('Főhangerő'), volume))), el('div', {},
      selection.bar, rows, message, addPanel,
      button(t('Set list megosztása'), () => openShare(store, { lists: [{ name: current.name, items }] }), 'btn wide'),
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
