import * as metronome from '../../audio/metronome.js';
import { setMasterVolume, getMasterVolume } from '../../audio/output.js';
import { getMeta, setMeta } from '../../db/schema.js';

export async function loadMetronome(db) {
  const saved = await getMeta(db, 'metronome');
  if (!saved || metronome.isRunning()) return;
  const { master = 0.8, ...rest } = saved;
  setMasterVolume(master);
  metronome.configure(rest);
}
export const saveMetronome = (db) =>
  setMeta(db, 'metronome', { ...metronome.settings, master: getMasterVolume() });
export async function saveMaster(db) {
  await setMeta(db, 'metronome', { ...await getMeta(db, 'metronome'), master: getMasterVolume() });
}
