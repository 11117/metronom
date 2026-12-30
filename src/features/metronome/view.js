import { setLabel, withIcon } from '../../ui/icons.js';
import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import * as metronome from '../../audio/metronome.js';
import { METERS, beatsPerBar, beatAt } from '../../audio/meter.js';
import { SOUNDS } from '../../audio/clicks.js';
import { setMasterVolume, getMasterVolume } from '../../audio/output.js';
import { saveMetronome, loadMetronome } from './store.js';

export function createMetronomeView(app) {
  const s = metronome.settings;
  let store = null, alive = true, taps = [];
  const button = (textContent, onclick, className = 'btn') => withIcon(el('button', { type: 'button', className, textContent, onclick }));
  const field = (text, control) => el('label', { className: 'field' }, el('span', { textContent: text }), control);
  const range = (onValue) => {
    const input = el('input', { type: 'range', min: 0, max: 100 });
    input.oninput = () => onValue(input.value / 100);
    return input;
  };
  const save = () => { if (store) saveMetronome(store.db).catch(() => {}); };
  const set = (changes) => { metronome.configure(changes); render(); save(); };

  const big = el('div', { className: 'note', ariaLive: 'off' });
  const ring = el('div', { className: 'ring' }, big, el('p', { textContent: 'BPM' }));
  const dots = el('div', { className: 'beats', ariaHidden: 'true' });
  const status = el('p', { role: 'status' });
  const bpm = el('input', { type: 'number', min: 30, max: 300, onchange: () => set({ bpm: Number(bpm.value) }) });
  const meter = el('select', { onchange: () => set({ meter: meter.value }) },
    ...Object.keys(METERS).map((m) => el('option', { value: m, textContent: m })));
  const sound = el('select', { onchange: () => set({ sound: sound.value }) },
    ...Object.entries(SOUNDS).map(([value, textContent]) => el('option', { value, textContent })));
  const unit = el('select', { onchange: () => set({ unit: unit.value }) },
    ...[['none', t('Folyamatos')], ['bars', t('Ütem')], ['min', t('Perc')]].map(([value, textContent]) => el('option', { value, textContent })));
  const length = el('input', { type: 'number', min: 1, max: 999, onchange: () => set({ length: Math.min(999, Math.max(1, Math.round(length.value) || 1)) }) });
  const accent = el('input', { type: 'checkbox', onchange: () => set({ accent: accent.checked }) });
  const own = range((v) => set({ volume: v }));
  const master = range((v) => { setMasterVolume(v); save(); });
  const toggle = button('', () => (metronome.isRunning() ? metronome.stop() : metronome.start()), 'btn wide');
  const tap = button(t('Koppintsd a tempót'), () => {
    const now = performance.now();
    if (now - taps.at(-1) > 2000) taps = [];
    taps = [...taps, now].slice(-5);
    if (taps.length > 1) set({ bpm: 60000 / ((now - taps[0]) / (taps.length - 1)) });
  }, 'btn ghost wide');

  function render() {
    big.textContent = s.bpm;
    bpm.value = s.bpm; meter.value = s.meter; sound.value = s.sound; unit.value = s.unit;
    length.value = s.length; length.disabled = s.unit === 'none';
    accent.checked = s.accent;
    dots.classList.toggle('flat', !s.accent);
    own.value = Math.round(s.volume * 100); master.value = Math.round(getMasterVolume() * 100);
    const on = metronome.isRunning();
    setLabel(toggle, on ? 'stop' : 'play', on ? t('Leállítás') : t('Indítás'));
    if (dots.children.length !== beatsPerBar(s.meter) || dots.dataset.meter !== s.meter) {
      dots.dataset.meter = s.meter;
      dots.replaceChildren(...Array.from({ length: beatsPerBar(s.meter) }, (_, i) =>
        el('i', { className: beatAt(i, s.meter).level ? 'strong' : '' })));
    }
  }

  const unsubscribe = metronome.subscribe((e) => {
    if (e.type === 'beat') {
      [...dots.children].forEach((d, i) => d.classList.toggle('on', i === e.beat));
      status.textContent = t('{n}. ütem', { n: e.bar + 1 });
      ring.classList.remove('pulse');
      void ring.offsetWidth; // az animáció újraindítása
      ring.classList.add('pulse');
      return;
    }
    if (e.type === 'stop') { for (const d of dots.children) d.classList.remove('on'); status.textContent = t('Leállítva.'); }
    render();
  });

  app.dbReady.then(async (ready) => { store = ready; await loadMetronome(ready.db); if (alive) render(); }).catch(() => {});
  render();

  return {
    nodes: [el('div', { className: 'split' },
      el('div', {},
        el('div', { className: 'panel glass dial' }, ring, dots, status,
          el('div', { className: 'stepper' }, button('−', () => set({ bpm: s.bpm - 1 })), bpm, button('+', () => set({ bpm: s.bpm + 1 }))),
          toggle, tap)),
      el('div', { className: 'panel glass' },
        field(t('Ütemmutató (x/8 esetén a BPM a nyolcadokat számolja)'), meter), field(t('Hangszín'), sound), el('label', { className: 'switch' }, el('span', { textContent: t('Az „egy” hangsúlyozása') }), accent),
        field(t('Időtartam'), unit), field(t('Hossz'), length),
        field(t('Metronóm hangerő'), own), field(t('Főhangerő'), master)))],
    leave() { alive = false; unsubscribe(); },
  };
}
