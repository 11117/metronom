import { getOutput } from './output.js';
import { setPlaying } from './session.js';
import { playClick } from './clicks.js';
import { beatAt, beatsPerBar } from './meter.js';

export const settings = { bpm: 100, meter: '4/4', sound: 'click', volume: 0.8, unit: 'none', length: 16, accent: true };
const listeners = new Set();
const emit = (event) => listeners.forEach((fn) => fn(event));
let run = null;

export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const isRunning = () => run !== null;

export function configure(changes) {
  Object.assign(settings, changes);
  settings.bpm = Math.min(300, Math.max(30, Math.round(settings.bpm) || 100));
  if (run) run.gain.gain.value = settings.volume;
  if (run && 'meter' in changes) run.index = 0, run.barOffset = run.bars;
}

export function stop() {
  if (!run) return;
  clearInterval(run.timer);
  run.pending.forEach(clearTimeout);
  run.gain.disconnect(); // az előre ütemezett hangokat is elnémítja
  run = null;
  setPlaying(false);
  emit({ type: 'stop' });
}

export async function start() {
  if (run) return;
  setPlaying(true); // még a koppintás eseményében, az első await előtt
  const { context, master } = getOutput();
  const gain = context.createGain();
  gain.gain.value = settings.volume;
  gain.connect(master);
  const mine = run = { gain, index: 0, bars: 0, barOffset: 0, pending: new Set(), next: 0, started: 0, timer: 0 };
  emit({ type: 'start' });
  await context.resume();
  if (run !== mine) return;
  mine.next = mine.started = context.currentTime + 0.05;

  const later = (time, fn) => {
    const id = setTimeout(() => { mine.pending.delete(id); fn(); }, Math.max(0, (time - context.currentTime) * 1000));
    mine.pending.add(id);
  };
  const tick = () => {
    // háttérben a böngésző ritkítja az időzítőt, ezért hosszabban előre ütemezünk
    const ahead = document.hidden ? 1.5 : 0.12;
    if (mine.next < context.currentTime) mine.next = context.currentTime + 0.02;
    while (mine.next < context.currentTime + ahead) {
      const info = beatAt(mine.index, settings.meter);
      const bar = mine.barOffset + info.bar;
      const over = (settings.unit === 'bars' && bar >= settings.length)
        || (settings.unit === 'min' && mine.next - mine.started >= settings.length * 60 - 0.001);
      if (over) { clearInterval(mine.timer); later(mine.next, stop); return; }
      playClick(context, gain, mine.next, settings.accent ? info.level : 0, settings.sound);
      later(mine.next, () => emit({ type: 'beat', bar, beat: info.beat, level: info.level, total: beatsPerBar(settings.meter) }));
      mine.bars = info.beat === beatsPerBar(settings.meter) - 1 ? bar + 1 : bar;
      mine.next += 60 / settings.bpm;
      mine.index++;
    }
  };
  mine.timer = setInterval(tick, 25);
  tick();
}
