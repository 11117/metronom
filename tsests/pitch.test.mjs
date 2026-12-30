import test from 'node:test';
import assert from 'node:assert';
import { detectPitch, FRAME_SIZE } from '../src/audio/pitch.js';
import { describePitch } from '../src/audio/notes.js';

// felhangos jel; a gyenge alaphang a mély húrokat utánozza
const tone = (f, sr, amps) => Float32Array.from({ length: FRAME_SIZE }, (_, i) =>
  amps.reduce((s, a, h) => s + (f * (h + 1) < sr / 2 ? a * Math.sin(2 * Math.PI * f * (h + 1) * i / sr + h) : 0), 0) * 0.2);

for (const sr of [44100, 48000]) {
  for (const f of [30.87, 41.2, 82.41, 110, 196, 329.63, 440, 493.9, 523.25, 659.3, 880, 1046.5, 1568, 2093]) {
    for (const amps of [[1], [1, 0.6, 0.4], [0.3, 1, 0.5]]) {
      test(`${f} Hz @ ${sr} [${amps}]`, () => {
        const hit = detectPitch(tone(f, sr, amps), sr);
        assert.ok(hit, 'nincs találat');
        const err = 1200 * Math.log2(hit.freq / f);
        assert.ok(Math.abs(err) < 3, `eltérés: ${err.toFixed(1)} cent`);
      });
    }
  }
}
test('csend', () => assert.equal(detectPitch(new Float32Array(FRAME_SIZE), 48000), null));
test('transzponálás', () => {
  assert.equal(describePitch(440, { transposition: 'Bb' }).name, 'H');
  assert.equal(describePitch(440, { transposition: 'Eb' }).name, 'F♯');
  assert.equal(describePitch(440, { transposition: 'F' }).name, 'E');
});
