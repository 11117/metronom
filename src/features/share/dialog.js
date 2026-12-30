import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { withIcon } from '../../ui/icons.js';
import { download } from '../backup/panel.js';
import { encode, decode, codeFrom, validate } from './codec.js';
import { buildPayload, toRecords, saveRecords } from './data.js';

const QR_MAX = 2300; // ennél hosszabb link már nem olvasható be megbízhatóan

const button = (textContent, onclick, className = 'btn') => withIcon(el('button', { type: 'button', className, textContent, onclick }));

function modal(title, ...children) {
  const dialog = el('dialog', { className: 'sheet glass' });
  dialog.append(el('h2', { textContent: title }), ...children, button(t('Bezárás'), () => dialog.close(), 'btn ghost'));
  const close = () => dialog.close();
  addEventListener('hashchange', close);
  dialog.addEventListener('close', () => { removeEventListener('hashchange', close); dialog.remove(); });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

async function qrSvg(text) {
  const { default: qrcode } = await import(new URL('../../../vendor/qrcode/qrcode.js', import.meta.url).href);
  const code = qrcode(0, 'L');
  code.addData(text);
  code.make();
  const size = code.getModuleCount(), NS = 'http://www.w3.org/2000/svg';
  let d = '';
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (code.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size + 8} ${size + 8}`);
  svg.setAttribute('class', 'qr');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'QR');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}

export async function openShare(store, request) {
  const status = el('p', { role: 'status', textContent: t('Dolgozom…') });
  const body = el('div');
  modal(t('Megosztás'), body, status);
  try {
    const { payload, skippedPdf } = await buildPayload(store, request);
    const link = `${location.origin}${location.pathname}#/import/${await encode(payload)}`;
    const fits = link.length <= QR_MAX && !skippedPdf;
    status.textContent = '';
    if (skippedPdf) body.append(el('p', { className: 'warn', textContent: t('A PDF kották nem férnek bele linkbe: küldd el fájlként (lent).') }));
    if (link.length <= QR_MAX) body.append(await qrSvg(link));
    else body.append(el('p', { textContent: t('Ez túl nagy QR-kódhoz. Küldd linkként vagy fájlként.') }));

    const address = el('input', { readOnly: true, value: link, ariaLabel: 'Link', onfocus: () => address.select() });
    const copy = button(t('Link másolása'), async () => {
      try { await navigator.clipboard.writeText(link); status.textContent = t('Link a vágólapon.'); }
      catch { address.select(); status.textContent = t('Jelöld ki és másold a linket.'); }
    });
    body.append(address, copy);
    if (navigator.share) body.append(button(t('Link küldése'), () => navigator.share({ url: link }).catch(() => {})));

    // fájl: mindent visz, a PDF-eket is
    const full = fits ? { payload } : await buildPayload(store, request, { withPdf: true });
    const name = `zenesz-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([JSON.stringify(full.payload)], name, { type: 'application/json' });
    body.append(button(t('Fájl mentése'), () => download(file, name)));
    // a megosztó-lapok a .json-t gyakran elutasítják, szövegfájlként viszont elfogadják
    const textFile = new File([file], name.replace('.json', '.txt'), { type: 'text/plain' });
    if (navigator.canShare?.({ files: [textFile] })) {
      body.append(button(t('Fájl küldése'), () => navigator.share({ files: [textFile] }).catch(() => {})));
    }
  } catch { status.textContent = t('A megosztás nem sikerült.'); }
}

// előnézet és megerősítés: a felhasználó jóváhagyása nélkül semmi nem kerül be
export function confirmImport(store, payload, onDone) {
  const status = el('p', { role: 'status' });
  const names = [...payload.lists.map((l) => `${t('Set list')}: ${l.name}`), ...payload.songs.map((s) => s.title)];
  const add = button(t('Hozzáadás'), async () => {
    add.disabled = true;
    try {
      await saveRecords(store.db, toRecords(payload, store.ctx));
      dialog.close();
      onDone?.();
    } catch { status.textContent = t('Nem sikerült:'); add.disabled = false; }
  });
  const dialog = modal(t('Megosztott anyag fogadása'),
    el('p', { textContent: t('{n} dal', { n: payload.songs.length }) }),
    el('ul', { className: 'results' }, ...names.map((n) => el('li', { textContent: n }))), add, status);
}

export async function receiveLink(store, text, onDone) {
  try { confirmImport(store, await decode(codeFrom(text)), onDone); }
  catch { modal(t('Megosztott anyag fogadása'), el('p', { textContent: t('A link hibás vagy hiányos.') })); }
}

export async function receiveFile(store, file, onDone) {
  try {
    if (file.size > 40e6) throw new Error('túl nagy');
    confirmImport(store, validate(JSON.parse(await file.text())), onDone);
  } catch { modal(t('Megosztott anyag fogadása'), el('p', { textContent: t('A fájl nem olvasható megosztásként.') })); }
}

export function receivePanel(store) {
  const input = el('input', { placeholder: t('Ide illeszd be a kapott linket'), ariaLabel: t('Ide illeszd be a kapott linket') });
  const file = el('input', { type: 'file', accept: '.json,.txt,application/json,text/plain' });
  const rerender = () => dispatchEvent(new HashChangeEvent('hashchange'));
  file.onchange = () => { if (file.files[0]) receiveFile(store, file.files[0], rerender); file.value = ''; };
  return el('details', { className: 'panel glass' }, withIcon(el('summary', { textContent: t('Megosztott anyag fogadása') })),
    input, button(t('Link megnyitása'), () => { if (input.value.trim()) receiveLink(store, input.value, rerender); }),
    el('label', { className: 'field' }, el('span', { textContent: t('vagy a kapott fájl') }), file));
}
