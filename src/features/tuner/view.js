import { setLabel, withIcon } from '../../ui/icons.js';
import { t, noteLabel, toInternalNotes } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { createTunerEngine } from '../../audio/engine.js';
import { createRecord, save, softDelete, list, getMeta, setMeta } from '../../db/schema.js';
import { PRESETS, noteName, parseNotes, matchString } from './profiles.js';

export function createTunerView(app) {
  const state = { a4: 440, transposition: 'C', profileId: 'chromatic' };
  let store = null, custom = [], locked = null, alive = true;

  const button = (textContent, onclick, className = 'btn') => withIcon(el('button', { type: 'button', className, textContent, onclick }));
  const note = el('div', { className: 'note', textContent: '–' });
  const detail = el('p', { role: 'status', textContent: t('Nyomd meg az Indítás gombot.') });
  const svg = (tag, attrs) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  };
  const meterSvg = svg('svg', { viewBox: '0 0 300 200', 'aria-hidden': 'true' });
  for (let c = -50; c <= 50; c += 5) {
    meterSvg.append(svg('line', { x1: 150, x2: 150, y1: 20, y2: c % 25 ? 30 : 40, transform: `rotate(${c * 1.4} 150 165)`, class: c ? 'tick' : 'tick zero' }));
  }
  const needle = svg('line', { x1: 150, y1: 105, x2: 150, y2: 30, class: 'needle' });
  meterSvg.append(needle);
  const dial = el('div', { className: 'panel glass dial' }, el('div', { className: 'gauge' }, meterSvg, note), detail);
  const chips = el('div', { className: 'chips', role: 'group', ariaLabel: t('Húrok') });
  const profile = el('select', { onchange: () => update({ profileId: profile.value }) });
  const transposition = el('select', { onchange: () => update({ transposition: transposition.value }) },
    ...['C', 'Bb', 'Eb', 'F'].map((t) => el('option', { value: t, textContent: t })));
  const a4 = el('input', { type: 'number', min: 415, max: 466, step: 1, onchange: () => update({ a4: Number(a4.value) }) });
  const remove = button(t('Profil törlése'), deleteProfile, 'btn ghost');
  const name = el('input', { placeholder: t('Név'), maxLength: 40, ariaLabel: t('Profil neve') });
  const notes = el('input', { placeholder: 'D2 A2 D3 G3 A3 D4', maxLength: 120, ariaLabel: t('Húrok hangjai') });
  const message = el('p', { role: 'status' });
  const toggle = button('', onToggle, 'btn wide');
  const setToggle = (on) => setLabel(toggle, on ? 'stop' : 'mic', on ? t('Leállítás') : t('Indítás'));
  setToggle(false);

  const current = () => [...PRESETS, ...custom].find((p) => p.id === state.profileId) ?? PRESETS[0];

  const engine = createTunerEngine({
    onReading: show,
    onStop: () => { setToggle(false); show(null); detail.textContent = t('Leállítva.'); },
  });

  function show(r) {
    if (!r) needle.style.transform = 'rotate(0deg)';
    dial.classList.remove('in-tune');
    for (const c of chips.children) c.classList.remove('heard');
    if (!r) { note.textContent = '–'; detail.textContent = t('Figyelek…'); return; }
    const strings = current().strings;
    let cents = r.cents, label = noteLabel(r.name) + r.octave;
    if (strings.length) {
      const m = matchString(r.freq, strings, state.a4, locked);
      cents = m.cents;
      label = noteLabel(noteName(m.midi));
      chips.children[m.index]?.classList.add('heard');
    }
    note.textContent = label;
    needle.style.transform = `rotate(${Math.max(-50, Math.min(50, cents)) * 1.4}deg)`;
    const good = r.stable && Math.abs(cents) <= 4;
    dial.classList.toggle('in-tune', good);
    const hint = good ? t('Pontos') : !r.stable ? t('Tartsd ki a hangot') : cents < 0 ? t('Húzd feljebb') : t('Engedd lejjebb');
    detail.textContent = `${hint} (${cents > 0 ? '+' : ''}${cents.toFixed(0)} cent, ${r.freq.toFixed(1)} Hz)`;
  }

  function render() {
    profile.replaceChildren(...[...PRESETS, ...custom].map((p) => el('option', { value: p.id, textContent: p.name })));
    const p = current();
    profile.value = p.id;
    a4.value = state.a4;
    transposition.value = state.transposition;
    transposition.disabled = p.strings.length > 0;
    remove.hidden = !custom.includes(p);
    chips.replaceChildren(...p.strings.map((midi, i) => {
      const chip = button(noteLabel(noteName(midi)), () => { locked = locked === i ? null : i; render(); }, 'chip');
      chip.ariaPressed = String(locked === i);
      return chip;
    }));
    engine.configure({ a4: state.a4, transposition: p.strings.length ? 'C' : state.transposition });
  }

  function update(changes) {
    if ('a4' in changes) changes.a4 = Math.min(466, Math.max(415, Math.round(changes.a4) || 440));
    if ('profileId' in changes) locked = null;
    Object.assign(state, changes);
    render();
    if (store) setMeta(store.db, 'tuner', state).catch(() => { message.textContent = t('A beállítás nem menthető.'); });
  }

  async function onToggle() {
    if (toggle.textContent !== t('Indítás')) { engine.stop(); setToggle(false); show(null); detail.textContent = t('Leállítva.'); return; }
    setToggle(true);
    detail.textContent = t('Figyelek…');
    try { await engine.start(); } catch (e) {
      setToggle(false);
      detail.textContent = e.name === 'NotAllowedError' ? t('Engedélyezd a mikrofont a böngésző beállításaiban.') : `${t('Nem indult el:')} ${e.message}`;
    }
  }

  async function saveProfile() {
    try {
      if (!store) throw new Error(t('A helyi adattár nem érhető el.'));
      if (!name.value.trim() || !notes.value.trim()) throw new Error(t('Adj meg nevet és hangokat.'));
      const strings = parseNotes(toInternalNotes(notes.value));
      if (strings.length > 12) throw new Error(t('Legfeljebb 12 húr adható meg.'));
      const record = await save(store.db, 'tuningProfiles', createRecord({ name: name.value.trim(), strings }, store.ctx));
      custom.push(record);
      name.value = notes.value = '';
      message.textContent = t('Profil mentve.');
      update({ profileId: record.id });
    } catch (e) { message.textContent = e.message; }
  }

  async function deleteProfile() {
    const p = current();
    try {
      await softDelete(store.db, 'tuningProfiles', p);
      custom = custom.filter((c) => c !== p);
      update({ profileId: 'chromatic' });
    } catch { message.textContent = t('A törlés nem sikerült.'); }
  }

  app.dbReady.then(async (ready) => {
    store = ready;
    Object.assign(state, await getMeta(ready.db, 'tuner'));
    custom = await list(ready.db, 'tuningProfiles', ready.ctx.workspaceId);
    if (alive) render();
  }).catch(() => { message.textContent = t('A helyi adattár nem érhető el, a beállítások nem mentődnek.'); });
  render();

  const onHide = () => { if (document.hidden) engine.stop(); };
  document.addEventListener('visibilitychange', onHide);

  const field = (text, control) => el('label', { className: 'field' }, el('span', { textContent: text }), control);
  return {
    nodes: [
      el('div', { className: 'split' }, el('div', {}, dial, chips, toggle), el('div', {},
      el('div', { className: 'panel glass' }, field(t('Hangszer'), profile)),
      el('div', { className: 'panel glass' },
        field(t('A4 referencia (Hz)'), el('div', { className: 'stepper' },
          button('−', () => update({ a4: state.a4 - 1 })), a4, button('+', () => update({ a4: state.a4 + 1 })))),
        field(t('Transzponálás (kromatikus módban)'), transposition)),
      el('details', { className: 'panel glass' }, withIcon(el('summary', { textContent: t('Saját hangolás') })),
        el('p', { textContent: t('Hang és oktáv, szóközzel elválasztva.') }),
        field(t('Név'), name), field(t('Húrok'), notes), button(t('Profil mentése'), saveProfile), remove, message))),
    ],
    leave() { alive = false; document.removeEventListener('visibilitychange', onHide); engine.stop(); },
  };
}
