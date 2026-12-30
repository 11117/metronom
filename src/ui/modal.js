import { t } from '../i18n.js';
import { el } from './dom.js';
import { withIcon } from './icons.js';

// felugró ablak; lapváltáskor magától bezárul
export function openModal(title, ...children) {
  const dialog = el('dialog', { className: 'modal' });
  const closer = withIcon(el('button', { type: 'button', className: 'btn ghost', textContent: t('Bezárás'), onclick: () => dialog.close() }));
  dialog.append(el('h2', { textContent: title }), ...children, closer);
  const close = () => dialog.close();
  addEventListener('hashchange', close);
  dialog.addEventListener('close', () => { removeEventListener('hashchange', close); dialog.remove(); });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
