import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { renderPdf } from './pdf.js';
import { parseChordPro } from './chordpro.js';
import { parseStaff, renderStaff } from './staff.js';

export function renderChart({ format, content, blobId }, options) {
  if (format === 'pdf') return renderPdf(blobId, options);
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
