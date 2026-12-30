import { el } from './dom.js';

const PATHS = {
  previous: 'M6 5h2.5v14H6zM19 5v14l-9.5-7z',
  next: 'M15.5 5H18v14h-2.5zM5 5l9.5 7L5 19z',
  play: 'M7 4.5v15L20 12z',
  stop: 'M6 6h12v12H6z',
  expand: 'M4 4h6v2.5H6.500V10H4zM14 4h6v6h-2.500V6.500H14zM4 14h2.500v3.500H10V20H4zM17.500 14H20v6h-6v-2.500h3.500z',
  collapse: 'M7.500 4H10v6H4V7.500h3.500zM14 4h2.500v3.500H20V10h-6zM4 14h6v6H7.500v-3.500H4zM14 14h6v2.500h-3.500V20H14z',
  update: 'M12 4a8 8 0 1 0 8 8h-2.5a5.5 5.5 0 1 1-1.6-3.9L13 11h7V4l-2.3 2.3A8 8 0 0 0 12 4z',
};

function icon(name) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'ico');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', PATHS[name]);
  svg.append(path);
  return svg;
}

// gomb felirata ikonnal; after: az ikon a szöveg után áll (pl. „Következő”)
export function setLabel(button, name, text, after = false) {
  const parts = [icon(name), el('span', { textContent: text })];
  button.classList.add('with-icon');
  button.replaceChildren(...(after ? parts.reverse() : parts));
  return button;
}
