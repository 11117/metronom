import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { METERS } from '../../audio/meter.js';

const field = (text, control) => el('label', { className: 'field' }, el('span', { textContent: text }), control);

// Cím, tempó, ütemmutató, hangsúly. onChange csak a megváltozott adatot kapja.
export function songFields(values, onChange) {
  const title = el('input', { value: values.title, maxLength: 100 });
  title.onchange = () => {
    const next = title.value.trim();
    if (next) onChange({ title: next }); else title.value = values.title;
  };
  const bpm = el('input', { type: 'number', min: 30, max: 300, value: values.bpm ?? 100 });
  const setBpm = (n) => {
    bpm.value = Math.min(300, Math.max(30, Math.round(n) || 100));
    onChange({ bpm: Number(bpm.value) });
  };
  bpm.onchange = () => setBpm(Number(bpm.value));
  const step = (text, by) => el('button', { type: 'button', className: 'btn', textContent: text, onclick: () => setBpm(Number(bpm.value) + by) });
  const meter = el('select', {}, ...Object.keys(METERS).map((m) => el('option', { value: m, textContent: m })));
  meter.value = values.meter ?? '4/4';
  meter.onchange = () => onChange({ meter: meter.value });
  const accent = el('input', { type: 'checkbox', checked: values.accent !== false });
  accent.onchange = () => onChange({ accent: accent.checked });
  return el('div', {}, field(t('Cím'), title),
    el('div', { className: 'field' }, el('span', { textContent: t('Tempó (BPM)') }), el('div', { className: 'stepper' }, step('−', -1), bpm, step('+', 1))),
    field(t('Ütemmutató'), meter),
    el('label', { className: 'switch' }, el('span', { textContent: t('Az „egy” hangsúlyozása') }), accent));
}
