// Vízszintes ujjmozdulat: balra = következő, jobbra = előző.
// Ránagyítva csak akkor vált, ha a lap az adott irányba már nem görgethető tovább.
export function onSwipe(area, allowed, step) {
  let start = null;
  area.addEventListener('touchstart', (e) => {
    const [touch] = e.touches;
    start = e.touches.length === 1 && allowed() ? {
      x: touch.clientX, y: touch.clientY, time: e.timeStamp,
      atLeft: area.scrollLeft <= 4, atRight: area.scrollLeft + area.clientWidth >= area.scrollWidth - 4,
    } : null;
  }, { passive: true });
  area.addEventListener('touchcancel', () => { start = null; });
  area.addEventListener('touchend', (e) => {
    if (!start || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - start.x, dy = e.changedTouches[0].clientY - start.y;
    const quick = e.timeStamp - start.time < 800;
    if (quick && Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy) && (dx < 0 ? start.atRight : start.atLeft)) step(dx < 0 ? 1 : -1);
    start = null;
  }, { passive: true });
}
