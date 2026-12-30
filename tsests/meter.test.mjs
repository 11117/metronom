import test from 'node:test';
import assert from 'node:assert';
import { beatAt, beatsPerBar } from '../src/audio/meter.js';

test('7/8 hangsúlyai', () => assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((i) => beatAt(i, '7/8').level), [2, 0, 1, 0, 1, 0, 0]));
test('ütemszámolás', () => assert.equal(beatAt(13, '6/8').bar, 2));
test('12/8 hossza', () => assert.equal(beatsPerBar('12/8'), 12));
