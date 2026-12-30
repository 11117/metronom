const median = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];
const cents = (a, b) => 1200 * Math.log2(a / b);

export function createStabilizer({ size = 8, maxSpread = 4 } = {}) {
  let history = [];
  return {
    reset() { history = []; },
    push(freq) {
      if (history.length && Math.abs(cents(freq, median(history))) > 60) history = [];
      history.push(freq);
      if (history.length > size) history.shift();
      const mid = median(history);
      const spread = median(history.map((f) => Math.abs(cents(f, mid))));
      return { freq: mid, spread, stable: history.length >= size / 2 && spread <= maxSpread };
    },
  };
}
