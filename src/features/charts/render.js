import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { openDatabase } from '../../db/schema.js';
import { download } from '../backup/panel.js';
import { parseChordPro } from './chordpro.js';
import { parseStaff, renderStaff } from './staff.js';

// A PDF-et a készülék saját olvasója nyitja meg (beépített megjelenítőhöz PDF.js kellene).
function pdfCard(blobId) {
  const open = async () => {
    const db = await openDatabase();
    const request = db.transaction('blobs').objectStore('blobs').get(blobId);
    request.onsuccess = () => { if (request.result) download(request.result.blob, request.result.name); db.close(); };
  };
  return el('div', {}, el('p', { textContent: t('PDF kotta.') }), el('button', { type: 'button', className: 'btn', textContent: t('PDF mentése / megnyitása'), onclick: open }));
}

export function renderChart({ format, content, blobId }) {
  if (format === 'pdf') return pdfCard(blobId);
  if (format === 'staff') return renderStaff(parseStaff(content));
  if (format === 'text') return el('pre', { className: 'sheet', textContent: content });
  return el('div', { className: 'sheet' }, ...parseChordPro(content).map((row) => {
    if (row.type === 'directive') {
      return ['title', 't', 'comment', 'c', 'subtitle'].includes(row.name) ? el('strong', { textContent: row.value }) : el('span');
    }
    if (!row.segments.length) return el('br');
    return el('div', {}, ...row.segments.map((s) => el('span', { className: 'seg' },
      el('b', { textContent: s.chord || '\u00a0' }), el('span', { textContent: s.text || '\u00a0' }))));
  }));
}
