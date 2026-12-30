export const DB_NAME = 'zenesz';
export const DB_VERSION = 1;
export const ROLES = Object.freeze(['admin', 'member', 'viewer']);

// store -> saját indexek (a közös indexek: workspaceId, updatedAt)
const STORES = {
  accounts: [],          // fiók-helyőrző: displayName, isLocal
  workspaces: [],        // name, type: personal|band|church
  memberships: ['accountId'],               // accountId, role
  songs: ['title'],      // title, artist, key, bpm, meter, tags[]
  chartVersions: ['songId'],                // songId, format: text|chordpro|staff|pdf, label, content, blobId
  annotations: ['chartVersionId'],          // chartVersionId, page, strokes[], contentHash
  setLists: [],          // name, date
  setListItems: ['setListId'],              // setListId, songId, chartVersionId, position, bpm, meter, duration{unit,value}
  tuningProfiles: [],    // name, a4, transposition, strings[]
  blobs: [],             // blob, mime, name
};

const req = (r) => new Promise((res, rej) => {
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
const done = (tx) => new Promise((res, rej) => {
  tx.oncomplete = () => res();
  tx.onabort = () => rej(tx.error);
});

export function openDatabase(name = DB_NAME) {
  const r = indexedDB.open(name, DB_VERSION);
  r.onupgradeneeded = () => {
    const db = r.result;
    for (const [store, indexes] of Object.entries(STORES)) {
      const os = db.createObjectStore(store, { keyPath: 'id' });
      for (const i of ['workspaceId', 'updatedAt', ...indexes]) os.createIndex(i, i);
    }
    db.createObjectStore('meta', { keyPath: 'key' }); // eszközbeállítások
  };
  return req(r).then((db) => {
    db.onversionchange = () => db.close();
    return db;
  });
}

// crypto.randomUUID csak biztonságos kontextusban (HTTPS / localhost) érhető el
export function createRecord(data, { ownerId, workspaceId }) {
  const now = new Date().toISOString();
  return { ...data, id: crypto.randomUUID(), ownerId, workspaceId,
    createdAt: now, updatedAt: now, deletedAt: null, rev: 1 };
}

export async function save(db, store, record) {
  const tx = db.transaction(store, 'readwrite');
  const os = tx.objectStore(store);
  let saved;
  const get = os.get(record.id);
  get.onsuccess = () => {
    const old = get.result;
    saved = old
      ? { ...record, rev: old.rev + 1, updatedAt: new Date().toISOString() }
      : record;
    os.put(saved);
  };
  await done(tx);
  return saved;
}

export const softDelete = (db, store, record) =>
  save(db, store, { ...record, deletedAt: new Date().toISOString() });

export async function list(db, store, workspaceId) {
  const index = db.transaction(store).objectStore(store).index('workspaceId');
  const rows = await req(index.getAll(workspaceId));
  return rows.filter((r) => !r.deletedAt);
}

// Első indításkor helyi fiók + személyes workspace; egy tranzakcióban.
export async function ensureDefaults(db) {
  const tx = db.transaction(['accounts', 'workspaces', 'memberships', 'meta'], 'readwrite');
  const meta = tx.objectStore('meta');
  let context;
  const get = meta.get('context');
  get.onsuccess = () => {
    if (get.result) { context = get.result.value; return; }
    const ownerId = crypto.randomUUID();
    const workspace = createRecord({ name: 'Saját', type: 'personal' }, { ownerId, workspaceId: null });
    workspace.workspaceId = workspace.id;
    const ids = { ownerId, workspaceId: workspace.id };
    const account = { ...createRecord({ displayName: 'Helyi felhasználó', isLocal: true }, ids), id: ownerId };
    tx.objectStore('accounts').add(account);
    tx.objectStore('workspaces').add(workspace);
    tx.objectStore('memberships').add(createRecord({ accountId: ownerId, role: 'admin' }, ids));
    context = ids;
    meta.add({ key: 'context', value: context });
  };
  await done(tx);
  return context;
}

export const getMeta = async (db, key) =>
  (await req(db.transaction('meta').objectStore('meta').get(key)))?.value;

export async function setMeta(db, key, value) {
  const tx = db.transaction('meta', 'readwrite');
  tx.objectStore('meta').put({ key, value });
  await done(tx);
}
