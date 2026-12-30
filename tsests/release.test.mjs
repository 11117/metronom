import test from 'node:test';
import assert from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import { validateBackup, STORES } from '../src/features/backup/validate.js';

const files = readdirSync('src', { recursive: true }).filter((f) => f.endsWith('.js'));
test('minden forrásfájl offline is elérhető', () => {
  const sw = readFileSync('sw.js', 'utf8');
  assert.deepEqual(files.filter((f) => !sw.includes(`./src/${f.replaceAll('\\', '/')}`)), []);
});
test('nincs veszélyes DOM- vagy kódfuttatás', () => {
  for (const f of files) assert.doesNotMatch(readFileSync(`src/${f}`, 'utf8'), /innerHTML|insertAdjacentHTML|eval\(|new Function|https?:\/\/(?!www\.w3\.org)/, f);
});
test('hibás mentés elutasítva', () => {
  const stores = Object.fromEntries(STORES.map((s) => [s, []]));
  assert.ok(validateBackup({ format: 'zenesz-backup', version: 1, stores }));
  stores.annotations = [{ id: 'a', updatedAt: 'x', chartVersionId: 'c', strokes: [{ color: 'url(x)', points: [[0, 0, 0]] }] }];
  assert.throws(() => validateBackup({ format: 'zenesz-backup', version: 1, stores }));
});
