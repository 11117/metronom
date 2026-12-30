import { openMic } from './mic.js';
import { detectPitch, FRAME_SIZE } from './pitch.js';
import { describePitch } from './notes.js';
import { createStabilizer } from './stability.js';

let listening = 0; // hány mikrofon van nyitva
export const isListening = () => listening > 0;

export function createTunerEngine({ onReading, onStop = () => {} }) {
  const options = { a4: 440, transposition: 'C' };
  const stabilizer = createStabilizer();
  let mic = null, timer = 0, starting = null, generation = 0;

  function stop() {
    generation++;
    clearInterval(timer);
    const current = mic;
    mic = null;
    stabilizer.reset();
    if (!current) return;
    listening--;
    current.close();
    onStop();
  }

  async function open() {
    const mine = generation;
    const opened = await openMic(FRAME_SIZE, stop);
    if (mine !== generation) { await opened.close(); return null; } // közben leállították
    mic = opened;
    listening++;
    const frame = new Float32Array(FRAME_SIZE);
    let silent = 0;
    timer = setInterval(() => {
      mic.analyser.getFloatTimeDomainData(frame);
      const hit = detectPitch(frame, mic.context.sampleRate);
      if (!hit) {
        if (++silent === 6) { stabilizer.reset(); onReading(null); }
        return;
      }
      silent = 0;
      const s = stabilizer.push(hit.freq);
      onReading({ ...describePitch(s.freq, options), clarity: hit.clarity, stable: s.stable, spread: s.spread });
    }, 60);
    return { sampleRate: mic.context.sampleRate, settings: mic.settings };
  }

  return {
    start() {
      if (mic) return Promise.resolve(null);
      starting ??= open().finally(() => { starting = null; });
      return starting;
    },
    stop,
    configure(changes) { Object.assign(options, changes); },
  };
}
