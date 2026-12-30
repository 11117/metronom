import test from 'node:test';
import assert from 'node:assert';
import { eraseAt, contentHash } from '../src/features/viewer/strokes.js';

test('radír', () => assert.equal(eraseAt([{ points: [[0.1, 0.1]] }, { points: [[0.5, 0.5]] }], 0.1, 0.105).length, 1));
test('tartalom-ujjlenyomat', () => assert.notEqual(contentHash('a'), contentHash('b')));
