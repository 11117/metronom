import { t } from '../../i18n.js';
import { beatsPerBar } from '../../audio/meter.js';

// becsült hossz másodpercben; null, ha folyamatos
export function itemSeconds({ bpm, meter, duration }) {
  if (duration.unit === 'min') return duration.value * 60;
  if (duration.unit === 'bars') return duration.value * beatsPerBar(meter) * 60 / bpm;
  return null;
}
export function totalLabel(items) {
  const known = items.map(itemSeconds).filter((s) => s !== null);
  const sum = Math.round(known.reduce((a, b) => a + b, 0));
  const open = items.length - known.length;
  return `${t('{n} dal', { n: items.length })}, ${Math.floor(sum / 60)}:${String(sum % 60).padStart(2, '0')}${open ? ` ${t('(+ {n} nyitott hosszú)', { n: open })}` : ''}`;
}
