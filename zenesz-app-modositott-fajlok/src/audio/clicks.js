import { t } from '../i18n.js';
export const SOUNDS = { click: t('Kattanás'), wood: t('Fadob'), beep: t('Sípszó'), hat: t('Cintányér') };
let noise = null;

// level: 2 = ütem eleje, 1 = csoport eleje, 0 = egyéb
export function playClick(context, destination, time, level, sound) {
  const gain = context.createGain();
  const peak = [0.45, 0.7, 1][level];
  const length = sound === 'beep' ? 0.08 : 0.05;
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(peak, time + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
  gain.connect(destination);

  let source;
  if (sound === 'hat') {
    if (noise?.sampleRate !== context.sampleRate) {
      noise = context.createBuffer(1, context.sampleRate / 10, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = [5000, 6500, 8000][level];
    source.connect(filter).connect(gain);
  } else {
    source = context.createOscillator();
    const base = { click: 1000, wood: 500, beep: 660 }[sound] ?? 1000;
    const freq = base * [1, 1.25, 1.5][level];
    source.type = { wood: 'triangle', beep: 'square' }[sound] ?? 'sine';
    source.frequency.setValueAtTime(freq, time);
    if (sound === 'wood') source.frequency.exponentialRampToValueAtTime(freq / 2, time + length);
    source.connect(gain);
  }
  source.start(time);
  source.stop(time + length + 0.01);
}
