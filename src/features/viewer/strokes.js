// A koordináták a lapszélességhez (1000 egység) arányítottak.
export const contentHash = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16);
};
export const eraseAt = (strokes, x, y, radius = 0.015) =>
  strokes.filter((s) => !s.points.some(([px, py]) => Math.hypot(px - x, py - y) < radius));
