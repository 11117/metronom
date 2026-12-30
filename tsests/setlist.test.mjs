import test from 'node:test';
import assert from 'node:assert';
import { itemSeconds, totalLabel } from '../src/features/setlist/model.js';

const item = (unit, value) => ({ bpm: 120, meter: '4/4', duration: { unit, value } });
test('hossz ütemből', () => assert.equal(itemSeconds(item('bars', 30)), 60));
test('összesítés', () => assert.equal(totalLabel([item('min', 2), item('none', 1)]), '2 dal, 2:00 (+ 1 nyitott hosszú)'));
