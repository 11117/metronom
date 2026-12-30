import { createTunerEngine } from '../src/audio/engine.js';

const $ = (s) => document.querySelector(s);
let info = '';
const engine = createTunerEngine({
  onReading: (r) => {
    $('#out').textContent = info + (r
      ? `${r.name}${r.octave}  ${r.cents.toFixed(1)} cent  ${r.freq.toFixed(2)} Hz  ${r.stable ? 'stabil' : '…'}`
      : 'csend');
  },
  onStop: () => { $('#out').textContent = 'Leállítva.'; },
});
$('#start').onclick = async () => {
  try {
    const r = await engine.start();
    if (!r) return;
    const s = r.settings;
    info = `${r.sampleRate} Hz | AEC:${s.echoCancellation} NS:${s.noiseSuppression} AGC:${s.autoGainControl}\n`;
  } catch (e) { $('#out').textContent = `Hiba: ${e.message}`; }
};
$('#stop').onclick = engine.stop;
$('#trans').onchange = (e) => engine.configure({ transposition: e.target.value });
$('#a4').onchange = (e) => {
  const a4 = Number(e.target.value);
  if (a4 >= 415 && a4 <= 466) engine.configure({ a4 });
};
