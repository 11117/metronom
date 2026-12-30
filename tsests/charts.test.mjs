import test from 'node:test';
import assert from 'node:assert';
import { parseChordPro } from '../src/features/charts/chordpro.js';
import { layout, step } from '../src/features/charts/staff.js';

test('akkordsor', () => assert.deepEqual(parseChordPro('a [C]b')[0].segments, [{ chord: '', text: 'a ' }, { chord: 'C', text: 'b' }]));
test('ütemvonal 3/4-ben', () => assert.deepEqual(layout({ meter: '3/4', notes: Array(6).fill({ dur: 4 }) }).map((n) => Boolean(n.bar)), [false, false, true, false, false, true]));
test('hangmagasság', () => assert.equal(step('E4'), 30));
