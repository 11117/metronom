import { setLabel, iconOnly, withIcon } from '../../ui/icons.js';
import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import * as metronome from '../../audio/metronome.js';
import { beatsPerBar, beatAt } from '../../audio/meter.js';
import { SOUNDS } from '../../audio/clicks.js';
import { setMasterVolume, getMasterVolume } from '../../audio/output.js';
import { saveMetronome } from '../metronome/store.js';
import { songFields } from '../charts/tempo.js';
import { createSongPicker } from '../setlist/picker.js';
import { read, updateSong, updateItem, addToList, swapItems, removeItem } from '../setlist/library.js';

const button = (textContent, onclick, className = 'tool') => withIcon(el('button', { type: 'button', className, textContent, onclick }));
const field = (text, control) => el('label', { className: 'field' }, el('span', { textContent: text }), control);
const option = (value, textContent) => el('option', { value, textContent });

// A kottanézet lábléce: léptetés, metronóm, dalbeállítások, set list.
export function createPlayer(store, listId, { step, jump, changed }) {
  let entries = [], index = 0, open = null, picker = null;
  const status = el('p', { role: 'status' });
  const fail = () => { status.textContent = t('A művelet nem sikerült (helyi adattár).'); };
  const drawer = el('div', { className: 'drawer', hidden: true });
  const dots = el('div', { className: 'beats', ariaHidden: 'true' });
  const previous = setLabel(button('', () => step(-1)), 'previous', t('Előző'));
  const next = setLabel(button('', () => step(1)), 'next', t('Következő'), true);
  const play = button('', () => (metronome.isRunning() ? metronome.stop() : metronome.start()));
  const tempoButton = button('', () => toggle('tempo'));
  const listButton = button(t('Set list'), () => toggle('list'));
  const footer = el('div', { className: 'bar player' }, dots,
    el('div', { className: 'transport' }, previous, play, next), tempoButton, listButton);

  const values = (entry) => {
    const source = entry.item ?? entry.song ?? {};
    return { title: entry.title, bpm: source.bpm ?? 100, meter: source.meter ?? '4/4', accent: source.accent !== false };
  };

  function label() {
    const { bpm, meter } = metronome.settings;
    const on = metronome.isRunning();
    setLabel(play, on ? 'stop' : 'play', on ? t('Metronóm ki') : t('Metronóm be'));
    setLabel(tempoButton, 'tempo', `${bpm} BPM, ${meter}`);
    const count = beatsPerBar(meter);
    if (dots.children.length !== count || dots.dataset.meter !== meter) {
      dots.dataset.meter = meter;
      dots.replaceChildren(...Array.from({ length: count }, (_, i) => el('i', { className: beatAt(i, meter).level ? 'strong' : '' })));
    }
    dots.classList.toggle('flat', !metronome.settings.accent);
  }

  // az aktuális dal beállításait adja a metronómnak; csak eltérésnél nyúl hozzá
  // restart: dalváltáskor a futó metronóm elölről indul
  function cue(entry, restart = false) {
    if (!entry) return;
    const { bpm, meter, accent } = values(entry);
    const duration = entry.item?.duration ?? { unit: 'none', value: metronome.settings.length };
    const wanted = { bpm, meter, accent, unit: duration.unit, length: duration.value };
    const differs = Object.keys(wanted).filter((k) => metronome.settings[k] !== wanted[k]);
    const again = metronome.isRunning() && (restart || differs.some((k) => ['meter', 'unit', 'length'].includes(k)));
    if (again) metronome.stop();
    if (differs.length) metronome.configure(Object.fromEntries(differs.map((k) => [k, wanted[k]])));
    if (again) metronome.start();
    label();
  }

  async function edit(changes) {
    const entry = entries[index];
    const { title, ...tempo } = changes;
    try {
      // a cím mindig a dalé; a tempó set listben csak ezé a bejegyzésé
      if (title !== undefined) await updateSong(store, entry.songId, { title });
      else if (entry.item) await updateItem(store, entry.item.id, tempo);
      else await updateSong(store, entry.songId, tempo);
      status.textContent = t('Mentve.');
      await changed();
    } catch { fail(); }
  }

  function tempoPanel() {
    const entry = entries[index];
    if (!entry?.song) return [el('p', { textContent: t('Még nincs dal') })];
    const s = metronome.settings;
    const parts = [songFields(values(entry), edit)];
    if (entry.item) {
      const unit = el('select', {}, option('none', t('Folyamatos')), option('bars', t('Ütem')), option('min', t('Perc')));
      const length = el('input', { type: 'number', min: 1, max: 999, value: entry.item.duration.value });
      unit.value = entry.item.duration.unit;
      unit.onchange = length.onchange = () => edit({ duration: { unit: unit.value, value: Math.min(999, Math.max(1, Math.round(length.value) || 1)) } });
      parts.push(field(t('Időtartam'), unit), field(t('Hossz (ütem vagy perc)'), length));
    }
    const remember = () => saveMetronome(store.db).catch(fail);
    const sound = el('select', {}, ...Object.entries(SOUNDS).map(([value, text]) => option(value, text)));
    sound.value = s.sound;
    sound.onchange = () => { metronome.configure({ sound: sound.value }); remember(); };
    const range = (current, apply) => {
      const input = el('input', { type: 'range', min: 0, max: 100, value: Math.round(current * 100) });
      input.oninput = () => { apply(input.value / 100); remember(); };
      return input;
    };
    parts.push(field(t('Hangszín'), sound),
      field(t('Metronóm hangerő'), range(s.volume, (v) => metronome.configure({ volume: v }))),
      field(t('Főhangerő'), range(getMasterVolume(), setMasterVolume)));
    return parts;
  }

  function listPanel() {
    if (!listId) return [addPanel()];
    const items = entries.map((e) => e.item);
    const act = (task) => task.then(changed).then(() => { if (open === 'list') render(); }, fail);
    const rows = el('ol', { className: 'queue' }, ...entries.map((entry, i) => {
      const chip = (text, name, onclick) => iconOnly(button('', onclick, 'chip'), { '↑': 'up', '↓': 'down', '✕': 'close' }[text], name);
      return el('li', { className: i === index ? 'current' : '' },
        button(`${i + 1}. ${entry.title}`, () => { jump(i); render(); }, 'link'),
        chip('↑', t('Feljebb'), () => { if (i > 0) act(swapItems(store, items[i], items[i - 1])); }),
        chip('↓', t('Lejjebb'), () => { if (i < items.length - 1) act(swapItems(store, items[i], items[i + 1])); }),
        chip('✕', t('Eltávolítás'), () => act(removeItem(store, items[i]))));
    }));
    picker ??= createSongPicker(store, listId, () => act(Promise.resolve()));
    return [rows, el('details', {}, withIcon(el('summary', { textContent: t('Dal hozzáadása') })), picker)];
  }

  // a kottatárból nyitva: az aktuális dal betehető egy set listbe
  function addPanel() {
    const box = el('div', {}, el('p', { textContent: t('Add ezt a dalt egy set listhez:') }));
    const entry = entries[index];
    if (!entry) return box;
    read(store, 'setLists').then((lists) => {
      if (!lists.length) { box.append(el('p', { textContent: t('Még nincs set list. A Set listek oldalon hozhatsz létre.') })); return; }
      box.append(...lists.map((l) => button(l.name, () => addToList(store, l.id, entry.song)
        .then(() => { status.textContent = t('Hozzáadva.'); }, fail))));
    }, fail);
    return box;
  }

  function render() {
    drawer.hidden = !open;
    tempoButton.ariaPressed = String(open === 'tempo');
    listButton.ariaPressed = String(open === 'list');
    const addOpen = drawer.querySelector('details')?.open;
    drawer.replaceChildren(...(open ? [...(open === 'tempo' ? tempoPanel() : listPanel()), status] : []));
    const details = drawer.querySelector('details');
    if (details && addOpen) details.open = true;
  }
  function toggle(which) {
    open = open === which ? null : which;
    status.textContent = '';
    drawer.replaceChildren();
    render();
  }

  const unsubscribe = metronome.subscribe((e) => {
    if (e.type !== 'beat') { [...dots.children].forEach((d) => d.classList.remove('on')); label(); return; }
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === e.beat));
  });

  return {
    drawer, footer, cue,
    show(nextEntries, at) {
      const moved = entries[index]?.songId !== nextEntries[at]?.songId || index !== at;
      entries = nextEntries;
      index = at;
      previous.disabled = index <= 0;
      next.disabled = index >= entries.length - 1;
      label();
      if (moved && open === 'tempo') render();
    },
    destroy() { unsubscribe(); },
  };
}
