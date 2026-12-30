const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'H'];
// írott hang = hangzó hang + eltolás (félhang); az oktáv hangszerenként eltérhet
export const TRANSPOSITIONS = Object.freeze({ C: 0, Bb: 2, Eb: 9, F: 7 });

export const midiToFreq = (midi, a4 = 440) => a4 * 2 ** ((midi - 69) / 12);

export function describePitch(freq, { a4 = 440, transposition = 'C' } = {}) {
  const exact = 69 + 12 * Math.log2(freq / a4);
  const midi = Math.round(exact);
  const written = midi + (TRANSPOSITIONS[transposition] ?? 0);
  return {
    freq, midi, cents: (exact - midi) * 100,
    name: NAMES[((written % 12) + 12) % 12],
    octave: Math.floor(written / 12) - 1,
    targetFreq: midiToFreq(midi, a4),
  };
}
