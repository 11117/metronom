import { t } from '../../i18n.js';
import { STORES, validateBackup, cleanSettings } from './validate.js';
import { getMeta, setMeta } from '../../db/schema.js';

const all = (db, store) => new Promise((res, rej) => {
  const r = db.transaction(store).objectStore(store).getAll();
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
const toBase64 = (blob) => new Promise((res, rej) => {
  const reader = new FileReader();
  reader.onload = () => res(reader.result.split(',')[1]);
  reader.onerror = () => rej(reader.error);
  reader.readAsDataURL(blob);
});
const fromBase64 = (data, type) => new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type });

export async function exportBackup(db) {
  const stores = {};
  for (const store of STORES) stores[store] = await all(db, store);
  stores.blobs = await Promise.all(stores.blobs.map(async ({ blob, ...rest }) => ({ ...rest, data: await toBase64(blob) })));
  const settings = { tuner: await getMeta(db, 'tuner'), metronome: await getMeta(db, 'metronome') };
  return new Blob([JSON.stringify({ format: 'zenesz-backup', version: 1, exportedAt: new Date().toISOString(), stores, settings })], { type: 'application/json' });
}

// Összefésülés: az újabb updatedAt nyer; egyetlen tranzakció (mindent vagy semmit).
export async function restoreBackup(db, ctx, file) {
  if (file.size > 100e6) throw new Error(t('A fájl túl nagy.'));
  const data = validateBackup(JSON.parse(await file.text()));
  const rows = { ...data.stores, blobs: data.stores.blobs.map(({ data: b64, ...rest }) => ({ ...rest, blob: fromBase64(b64, rest.mime) })) };
  let count = 0;
  await new Promise((res, rej) => {
    const tx = db.transaction(STORES, 'readwrite');
    tx.oncomplete = res;
    tx.onabort = () => rej(tx.error);
    for (const store of STORES) {
      const os = tx.objectStore(store);
      for (const row of rows[store]) {
        const get = os.get(row.id);
        get.onsuccess = () => {
          const old = get.result;
          const undelete = old?.deletedAt && !row.deletedAt;
          if (old && !undelete && old.updatedAt >= row.updatedAt) return;
          const changes = undelete ? { updatedAt: new Date().toISOString(), rev: old.rev + 1 } : {};
          os.put({ ...row, ...changes, ownerId: ctx.ownerId, workspaceId: ctx.workspaceId });
          count++;
        };
      }
    }
  });
  for (const [key, value] of Object.entries(cleanSettings(data.settings))) await setMeta(db, key, value);
  return count;
}
