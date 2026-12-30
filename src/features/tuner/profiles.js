import { t } from '../../i18n.js';
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, H: 11, B: 10 };
const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'H'];

export const noteName = (midi) => NAMES[midi % 12] + (Math.floor(midi / 12) - 1);

// Magyar jelölés: H = a fehér billentyű, B = B♭
export function parseNotes(text) {
  return text.trim().split(/[\s,;]+/).map((token) => {
    const m = /^([A-H])([#♯b♭]?)([0-8])$/i.exec(token);
    const step = m && STEPS[m[1].toUpperCase()];
    if (step === undefined || step === null) throw new Error(t('Ismeretlen hang: „{n}”', { n: token }));
    const shift = m[2] === '' ? 0 : '#♯'.includes(m[2]) ? 1 : -1;
    return (Number(m[3]) + 1) * 12 + step + shift;
  });
}

const preset = (id, name, notes) => ({ id, name, strings: notes ? parseNotes(notes) : [] });
export const PRESETS = [
  preset('chromatic', t('Kromatikus (fúvósok is)')),
  preset('guitar', t('Gitár, 6 húros'), 'E2 A2 D3 G3 H3 E4'),
  preset('guitar-dropd', t('Gitár, drop D'), 'D2 A2 D3 G3 H3 E4'),
  preset('guitar-dadgad', t('Gitár, DADGAD'), 'D2 A2 D3 G3 A3 D4'),
  preset('guitar7', t('Gitár, 7 húros'), 'H1 E2 A2 D3 G3 H3 E4'),
  preset('guitar8', t('Gitár, 8 húros'), 'F#1 H1 E2 A2 D3 G3 H3 E4'),
  preset('guitar12', t('Gitár, 12 húros'), 'E2 E3 A2 A3 D3 D4 G3 G4 H3 H3 E4 E4'),
  preset('bass4', t('Basszus, 4 húros'), 'E1 A1 D2 G2'),
  preset('bass5', t('Basszus, 5 húros'), 'H0 E1 A1 D2 G2'),
  preset('bass6', t('Basszus, 6 húros'), 'H0 E1 A1 D2 G2 C3'),
  preset('ukulele', t('Ukulele'), 'G4 C4 E4 A4'),
  preset('violin', t('Hegedű'), 'G3 D4 A4 E5'),
  preset('viola', t('Brácsa'), 'C3 G3 D4 A4'),
  preset('cello', t('Cselló'), 'C2 G2 D3 A3'),
  preset('mandolin', t('Mandolin'), 'G3 D4 A4 E5'),
  preset('banjo', t('Bendzsó, 5 húros'), 'G4 D3 G3 H3 D4'),
];

export function matchString(freq, strings, a4, locked = null) {
  const cents = (midi) => 1200 * Math.log2(freq / (a4 * 2 ** ((midi - 69) / 12)));
  let index = locked;
  if (index === null) {
    index = 0;
    strings.forEach((m, i) => { if (Math.abs(cents(m)) < Math.abs(cents(strings[index]))) index = i; });
  }
  return { index, midi: strings[index], cents: cents(strings[index]) };
}
