import test from 'node:test';
import assert from 'node:assert';
import { PRESETS, parseNotes, matchString } from '../src/features/tuner/profiles.js';

test('magyar hangnevek', () => assert.deepEqual(parseNotes('A4 H3 B3 F#1'), [69, 59, 58, 30]));
test('hibás bemenet', () => assert.throws(() => parseNotes('X2')));
test('12 húros', () => assert.equal(PRESETS.find((p) => p.id === 'guitar12').strings.length, 12));
test('legközelebbi húr', () => {
  const s = parseNotes('E2 E3 A2');
  assert.equal(matchString(165, s, 440).index, 1);
  assert.equal(matchString(165, s, 440, 0).index, 0);
});
