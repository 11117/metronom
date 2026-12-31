import { lang } from '../../i18n.js';
import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { withIcon } from '../../ui/icons.js';
import { download } from '../backup/panel.js';
import { DOCUMENTS } from './text.js';

const pick = (id) => DOCUMENTS[id][lang === 'hu' ? 'hu' : 'en'];

export function legalLinks() {
  return el('div', { className: 'panel glass' }, ...Object.keys(DOCUMENTS).map((id) =>
    el('a', { className: 'row', href: `#/settings/${id}`, textContent: pick(id)[0] })));
}

export function legalPage(id) {
  const [title, sections] = pick(id);
  const plain = [title, ...sections.map(([head, ...body]) => [head, ...body].join('\n'))].join('\n\n');
  return el('article', { className: 'legal' },
    withIcon(el('a', { href: '#/settings', textContent: t('Beállítás') })),
    el('h1', { textContent: title }),
    el('div', { className: 'panel glass' }, ...sections.flatMap(([head, ...body]) =>
      [el('h2', { textContent: head }), ...body.map((text) => el('p', { textContent: text }))])),
    withIcon(el('button', { type: 'button', className: 'btn', textContent: t('Mentés szövegfájlként'),
      onclick: () => download(new Blob([plain], { type: 'text/plain;charset=utf-8' }), `cadenzia-${id}.txt`) })));
}
