import { createRecord, save, softDelete, list } from '../../db/schema.js';
import { extractText } from '../charts/pdf.js';

export const read = (store, name) => list(store.db, name, store.ctx.workspaceId);

// Sorban mentünk, hogy a gyors egymás utáni módosítások ne írják felül egymást.
let queue = Promise.resolve();
export const inOrder = (task) => {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
};

// cím, tempó, ütemmutató, hangsúly; a tempóadatok a dal set list-bejegyzéseibe is átkerülnek
export const updateSong = (store, songId, changes) => inOrder(async () => {
  const song = (await read(store, 'songs')).find((s) => s.id === songId);
  if (!song) return null;
  const saved = await save(store.db, 'songs', { ...song, ...changes });
  const { title, ...tempo } = changes;
  if (Object.keys(tempo).length) {
    for (const item of (await read(store, 'setListItems')).filter((i) => i.songId === songId)) {
      await save(store.db, 'setListItems', { ...item, ...tempo });
    }
  }
  return saved;
});

export const updateItem = (store, itemId, changes) => inOrder(async () => {
  const item = (await read(store, 'setListItems')).find((i) => i.id === itemId);
  return item && save(store.db, 'setListItems', { ...item, ...changes });
});

export const listItems = async (store, listId) =>
  (await read(store, 'setListItems')).filter((i) => i.setListId === listId).sort((a, b) => a.position - b.position);

export const addToList = (store, listId, song, extra = {}) => inOrder(async () => {
  const items = await listItems(store, listId);
  return save(store.db, 'setListItems', createRecord({
    setListId: listId, songId: song.id, chartVersionId: null, position: (items.at(-1)?.position ?? 0) + 1,
    bpm: song.bpm ?? 100, meter: song.meter ?? '4/4', accent: song.accent !== false,
    duration: { unit: 'none', value: 4 }, ...extra,
  }, store.ctx));
});

export const swapItems = (store, a, b) => inOrder(async () => {
  await save(store.db, 'setListItems', { ...a, position: b.position });
  await save(store.db, 'setListItems', { ...b, position: a.position });
});

export const removeItem = (store, item) => inOrder(() => softDelete(store.db, 'setListItems', item));

// a korábban importált PDF-ek szövegét egyszer, utólag olvassa ki
export const indexPdfs = (store) => inOrder(async () => {
  const missing = (await read(store, 'chartVersions')).filter((v) => v.format === 'pdf' && v.text === undefined);
  if (!missing.length) return false;
  const blobs = await read(store, 'blobs');
  for (const version of missing) {
    const file = blobs.find((b) => b.id === version.blobId);
    if (!file?.blob) continue;
    await save(store.db, 'chartVersions', { ...version, text: await extractText(file.blob).catch(() => '') });
  }
  return true;
});
