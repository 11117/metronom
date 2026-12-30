// YIN két lépcsőben: durva keresés ritkított jelen, finomítás teljes mintavételen.
export const FRAME_SIZE = 8192;
const MIN_HZ = 27, MAX_HZ = 2500, THRESHOLD = 0.15, MIN_RMS = 0.003;

function difference(x, tau, len) {
  let sum = 0;
  for (let i = 0; i < len; i++) { const d = x[i] - x[i + tau]; sum += d * d; }
  return sum;
}
// parabolikus interpoláció a minimum körül
const offset = (a, b, c) => {
  const den = a - 2 * b + c;
  return den > 0 ? (a - c) / (2 * den) : 0;
};

function yin(x, minTau, maxTau, len, threshold) {
  const cmnd = new Float32Array(maxTau + 1).fill(1);
  let running = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    const d = difference(x, tau, len);
    running += d;
    cmnd[tau] = running ? (d * tau) / running : 1;
  }
  for (let tau = Math.max(2, minTau); tau < maxTau; tau++) {
    if (cmnd[tau] < threshold) {
      while (tau + 1 < maxTau && cmnd[tau + 1] < cmnd[tau]) tau++;
      if (cmnd[tau + 1] < cmnd[tau]) return null; // a tartomány szélén nincs valódi minimum
      return { tau: tau + offset(cmnd[tau - 1], cmnd[tau], cmnd[tau + 1]), clarity: 1 - cmnd[tau] };
    }
  }
  return null;
}

export function detectPitch(frame, sampleRate) {
  let mean = 0, energy = 0;
  for (const v of frame) mean += v;
  mean /= frame.length;
  for (const v of frame) energy += (v - mean) ** 2;
  if (Math.sqrt(energy / frame.length) < MIN_RMS) return null;

  const factor = Math.max(1, Math.floor(sampleRate / 11000));
  // 1. magas hangok (500 Hz felett) teljes mintavételen, mert ritkítva oktávot tévesztene
  let hit = yin(frame, Math.floor(sampleRate / MAX_HZ), Math.ceil(sampleRate / 500), 2048, 0.1);
  let coarse;
  if (hit) coarse = hit.tau;
  else {
    // 2. a többi ritkított jelen
    const low = new Float32Array(Math.floor(frame.length / factor));
    for (let i = 0; i < low.length; i++) {
      let s = 0;
      for (let j = 0; j < factor; j++) s += frame[i * factor + j];
      low[i] = s / factor - mean;
    }
    const rate = sampleRate / factor;
    const maxTau = Math.min(Math.ceil(rate / MIN_HZ), low.length >> 1);
    hit = yin(low, Math.max(2, Math.floor(rate / MAX_HZ)), maxTau, low.length - maxTau - 1, THRESHOLD);
    if (!hit) return null;
    coarse = hit.tau * factor;
  }

  const from = Math.max(2, Math.floor(coarse) - factor * 2);
  const to = Math.ceil(coarse) + factor * 2;
  const fineLen = Math.min(4096, frame.length - to - 1);
  const diffs = [];
  for (let tau = from; tau <= to; tau++) diffs.push(difference(frame, tau, fineLen));
  let i = 1;
  for (let k = 2; k < diffs.length - 1; k++) if (diffs[k] < diffs[i]) i = k;
  const tau = from + i + offset(diffs[i - 1], diffs[i], diffs[i + 1]);
  return { freq: sampleRate / tau, clarity: hit.clarity };
}
