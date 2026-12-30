// A jegyzetek mindig az egyoszlopos elrendezés koordinátáiban tárolódnak (egység = 1000 px).
// Kétoldalas nézetben a lapok mérete nem változik, csak a helyük: elég eltolni a vonalakat.
export const GAP = 12;

// lapok a képernyőn: { left, top, height } -> a tárolt helyükhöz képesti eltolás
export function pageBoxes(shown) {
  let storedTop = 0;
  return shown.map(({ left, top, height }) => {
    const box = { left, top, height, storedTop, dx: left / 1000, dy: (top - storedTop) / 1000 };
    storedTop += height + GAP;
    return box;
  });
}

// melyik laphoz tartozik egy tárolt pont
export const offsetOfStored = (boxes, y) => boxes.findLast((b) => y * 1000 >= b.storedTop) ?? boxes[0] ?? { dx: 0, dy: 0 };

// melyik lapra mutat egy képernyőpont (egységben)
export function offsetOfShown(boxes, x, y) {
  const left = Math.max(0, ...boxes.map((b) => b.left).filter((l) => x * 1000 >= l));
  const column = boxes.filter((b) => b.left === left);
  return column.findLast((b) => y * 1000 >= b.top) ?? column[0] ?? { dx: 0, dy: 0 };
}
