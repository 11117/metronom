import { withIcon } from '../../ui/icons.js';
import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { exportBackup, restoreBackup } from './backup.js';
import { importFiles } from '../../import/adapters.js';

export function download(blob, name) {
  const link = el('a', { href: URL.createObjectURL(blob), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

export function createBackupPanel(app) {
  const status = el('p', { role: 'status' });
  const run = async (task) => {
    status.textContent = t('Dolgozom…');
    try { status.textContent = await task(await app.dbReady); } catch (e) { status.textContent = `${t('Nem sikerült:')} ${e.message}`; }
  };
  const picker = (label, props, task) => {
    const input = el('input', { type: 'file', ...props });
    input.onchange = () => { const files = [...input.files]; input.value = ''; if (files.length) run((r) => task(r, files)); };
    return el('label', { className: 'field' }, withIcon(el('span', { textContent: label })), input);
  };
  return el('div', { className: 'panel glass' },
    withIcon(el('button', { type: 'button', className: 'btn', textContent: t('Biztonsági mentés letöltése'), onclick: () => run(async ({ db }) => {
      download(await exportBackup(db), `cadenzia-mentes-${new Date().toISOString().slice(0, 10)}.json`);
      return t('A mentés elkészült.');
    }) })),
    picker(t('Mentés visszatöltése'), { accept: '.json' }, async ({ db, ctx }, [file]) =>
      t('{n} elem került be vagy frissült. A beállítások az oldal újratöltése után érvényesek.', { n: await restoreBackup(db, ctx, file) })),
    picker(t('Kották importálása (ChordPro, PDF, terv JSON)'), { multiple: true, accept: '.cho,.crd,.chopro,.chordpro,.pro,.txt,.json,.pdf' }, async ({ db, ctx }, files) => {
      const r = await importFiles(db, ctx, files);
      return [t('{n} dal importálva.', { n: r.songs.length }), ...r.warnings].join(' ');
    }),
    status);
}
