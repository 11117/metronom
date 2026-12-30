import { openDatabase, ensureDefaults, createRecord, save, softDelete, list } from '../src/db/schema.js';

const out = document.querySelector('#out');
const lines = [];
const check = (name, ok) => lines.push(`${ok ? 'OK ' : 'HIBA'} ${name}`);
const NAME = 'zenesz-test';

try {
  const db = await openDatabase(NAME);
  const ctx = await ensureDefaults(db);
  check('alap workspace egyszer jön létre', (await ensureDefaults(db)).workspaceId === ctx.workspaceId);
  const song = await save(db, 'songs', createRecord({ title: 'Próba' }, ctx));
  check('mentés és listázás', (await list(db, 'songs', ctx.workspaceId)).length === 1);
  const changed = await save(db, 'songs', { ...song, title: 'Próba 2' });
  check('rev növekszik', changed.rev === 2);
  await softDelete(db, 'songs', changed);
  check('törölt dal nem látszik', (await list(db, 'songs', ctx.workspaceId)).length === 0);
  db.close();
  indexedDB.deleteDatabase(NAME);
} catch (e) {
  check(e.message, false);
}
out.textContent = lines.join('\n');
