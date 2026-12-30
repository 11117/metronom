import { withIcon } from '../ui/icons.js';
import { t } from '../i18n.js';
import { el } from '../ui/dom.js';
import { importFiles } from './adapters.js';

export const ACCEPT = '.cho,.crd,.chopro,.chordpro,.pro,.txt,.json,.pdf';

// listId: ebbe a set listbe kerülnek a dalok; null: csak a kottatárba
export function importControl(store, listId, onDone) {
  const status = el('p', { role: 'status' });
  const input = el('input', { type: 'file', multiple: true, accept: ACCEPT });
  input.onchange = async () => {
    const files = [...input.files];
    input.value = '';
    if (!files.length) return;
    status.textContent = t('Dolgozom…');
    try {
      const r = await importFiles(store.db, store.ctx, files, { listId });
      status.textContent = [t('{n} dal importálva.', { n: r.songs.length }), ...r.warnings].join(' ');
      if (r.songs.length) onDone(r);
    } catch (e) { status.textContent = `${t('Nem sikerült:')} ${e.message}`; }
  };
  return el('div', {}, el('label', { className: 'field' },
    withIcon(el('span', { textContent: t('Kották importálása (ChordPro, PDF, terv JSON)') })), input), status);
}
