import { withIcon } from '../../ui/icons.js';
import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { openDatabase } from '../../db/schema.js';
import { download } from '../backup/panel.js';

// A PDF.js (vendor/pdfjs) csak akkor töltődik be, amikor először kell.
const vendor = (path) => new URL(`../../../vendor/pdfjs/${path}`, import.meta.url).href;
let library = null;
const pdfjs = () => library ??= import(vendor('pdf.min.js')).then((lib) => {
  lib.GlobalWorkerOptions.workerSrc = vendor('pdf.worker.min.js');
  return lib;
});

async function open(blob) {
  const lib = await pdfjs();
  return lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), standardFontDataUrl: vendor('fonts/'), isEvalSupported: false });
}

async function stored(blobId) {
  const db = await openDatabase();
  return new Promise((res, rej) => {
    const request = db.transaction('blobs').objectStore('blobs').get(blobId);
    request.onsuccess = () => { db.close(); request.result ? res(request.result) : rej(new Error('nincs fájl')); };
    request.onerror = () => { db.close(); rej(request.error); };
  });
}

// a PDF szövege a kereséshez; beszkennelt (képi) PDF-nél üres
export async function extractText(blob) {
  const task = await open(blob);
  try {
    const doc = await task.promise;
    let text = '';
    for (let n = 1; n <= Math.min(doc.numPages, 100); n++) {
      const { items } = await (await doc.getPage(n)).getTextContent();
      text += items.map((i) => (i.str ?? '') + (i.hasEOL ? '\n' : '')).join('') + '\n';
    }
    return text.trim().slice(0, 200000);
  } finally { await task.destroy(); }
}

const live = new Map(); // megjelenített dokumentumok: elem -> betöltés
function cleanUp() {
  for (const [node, task] of live) if (!node.isConnected) { live.delete(node); task.destroy(); }
}

// Az oldalak egymás alatt; egy oldal akkor rajzolódik ki, amikor a közelébe görgetnek.
// A visszaadott elem .ready ígérete akkor teljesül, amikor a lap magassága már végleges.
export function renderPdf(blobId, { save = true } = {}) {
  const pages = el('div', { className: 'pdf' }, el('p', { textContent: t('Dolgozom…') }));
  const root = el('div', {}, pages);
  if (save) {
    root.prepend(withIcon(el('button', { type: 'button', className: 'btn', textContent: t('PDF mentése / megnyitása'),
      onclick: () => stored(blobId).then((r) => download(r.blob, r.name), () => {}) })));
  }
  root.ready = (async () => {
    cleanUp();
    const task = await open((await stored(blobId)).blob);
    const doc = await task.promise;
    live.set(root, task);
    const waiting = new Map();
    const watcher = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting || !waiting.has(target)) continue;
        const page = waiting.get(target);
        waiting.delete(target);
        watcher.unobserve(target);
        const viewport = page.getViewport({ scale: 1500 / page.getViewport({ scale: 1 }).width });
        target.width = viewport.width;
        target.height = viewport.height;
        page.render({ canvasContext: target.getContext('2d'), viewport }).promise.catch(() => {});
      }
    }, { rootMargin: '600px' });
    const canvases = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const { width, height } = page.getViewport({ scale: 1 });
      const canvas = el('canvas', { width: 1, height: 1, ariaLabel: `PDF ${n}/${doc.numPages}` });
      canvas.style.aspectRatio = `${width} / ${height}`;
      waiting.set(canvas, page);
      canvases.push(canvas);
    }
    pages.replaceChildren(...canvases);
    canvases.forEach((c) => watcher.observe(c));
  })().catch(() => { pages.replaceChildren(el('p', { textContent: t('A PDF nem jeleníthető meg.') })); });
  return root;
}
