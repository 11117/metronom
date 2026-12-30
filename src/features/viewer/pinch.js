// Kétujjas („csípős”) nagyítás: az ujjak közti pont a helyén marad.
export function onPinch(area, { zoom, scale }, onStart = () => {}) {
  let pinch = null;
  const measure = ([a, b]) => {
    const box = area.getBoundingClientRect();
    return {
      distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
      x: (a.clientX + b.clientX) / 2 - box.left, y: (a.clientY + b.clientY) / 2 - box.top,
    };
  };
  area.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 2) return;
    onStart();
    const { distance, x, y } = measure(e.touches);
    const from = zoom();
    pinch = { distance, from, contentX: (area.scrollLeft + x) / from, contentY: (area.scrollTop + y) / from };
  }, { passive: true });
  area.addEventListener('touchmove', (e) => {
    if (!pinch || e.touches.length !== 2 || !pinch.distance) return;
    e.preventDefault();
    const { distance, x, y } = measure(e.touches);
    scale(pinch.from * distance / pinch.distance);
    area.scrollLeft = pinch.contentX * zoom() - x;
    area.scrollTop = pinch.contentY * zoom() - y;
  }, { passive: false });
  const end = (e) => { if (e.touches.length < 2) pinch = null; };
  area.addEventListener('touchend', end);
  area.addEventListener('touchcancel', end);
}
