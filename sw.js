// Minden kiadásnál növeld a VERSION értékét, és vedd fel az új fájlokat.
const VERSION = 'v25';
const PREFIX = `zenesz:${self.registration.scope}:`;
const CACHE = PREFIX + VERSION;
const FILES = [
  './', './index.html', './manifest.webmanifest',
  './styles/tokens.css', './styles/app.css',
  './src/app.js', './src/router.js', './src/ui/dom.js', './src/ui/icons.js', './src/ui/update.js', './src/ui/views.js', './src/db/schema.js',
  './src/features/tuner/view.js', './src/features/tuner/profiles.js',
  './src/features/metronome/view.js', './src/audio/output.js', './src/audio/clicks.js',
  './src/audio/meter.js', './src/audio/metronome.js', './src/audio/session.js',
  './src/features/setlist/view.js', './src/features/setlist/model.js', './src/features/metronome/store.js',
  './src/features/charts/view.js', './src/features/charts/render.js', './src/features/charts/staff.js',
  './src/features/charts/chordpro.js',
  './src/features/viewer/viewer.js', './src/features/viewer/strokes.js',
  './src/core/adapters.js', './src/import/adapters.js', './src/import/control.js',
  './src/features/setlist/library.js', './src/features/setlist/search.js', './src/features/setlist/picker.js',
  './src/features/legal/operator.js', './src/features/legal/text.js', './src/features/legal/view.js',
  './src/features/share/codec.js', './src/features/share/data.js', './src/features/share/bytes.js', './src/features/share/dialog.js',
  './src/features/select/select.js', './src/ui/modal.js', './src/version.js', './vendor/qrcode/qrcode.js',
  './src/features/charts/tempo.js', './src/features/viewer/player.js', './src/features/viewer/layout.js', './src/features/viewer/swipe.js', './src/features/viewer/pinch.js',
  './src/features/backup/panel.js', './src/features/backup/backup.js', './src/features/backup/validate.js',
  './src/i18n.js', './src/i18n/strings.js',
  './src/audio/engine.js', './src/audio/mic.js', './src/audio/pitch.js', './src/audio/notes.js', './src/audio/stability.js',
  './src/features/charts/pdf.js', './vendor/pdfjs/pdf.min.js', './vendor/pdfjs/pdf.worker.min.js',
  './vendor/pdfjs/fonts/FoxitDingbats.pfb',
  './vendor/pdfjs/fonts/FoxitFixed.pfb',
  './vendor/pdfjs/fonts/FoxitFixedBold.pfb',
  './vendor/pdfjs/fonts/FoxitFixedBoldItalic.pfb',
  './vendor/pdfjs/fonts/FoxitFixedItalic.pfb',
  './vendor/pdfjs/fonts/FoxitSerif.pfb',
  './vendor/pdfjs/fonts/FoxitSerifBold.pfb',
  './vendor/pdfjs/fonts/FoxitSerifBoldItalic.pfb',
  './vendor/pdfjs/fonts/FoxitSerifItalic.pfb',
  './vendor/pdfjs/fonts/FoxitSymbol.pfb',
  './vendor/pdfjs/fonts/LICENSE_FOXIT',
  './vendor/pdfjs/fonts/LICENSE_LIBERATION',
  './vendor/pdfjs/fonts/LiberationSans-Bold.ttf',
  './vendor/pdfjs/fonts/LiberationSans-BoldItalic.ttf',
  './vendor/pdfjs/fonts/LiberationSans-Italic.ttf',
  './vendor/pdfjs/fonts/LiberationSans-Regular.ttf',
  './assets/icons/icon-192.png', './assets/icons/icon-512.png', './assets/icons/maskable-512.png',
].map((p) => new URL(p, self.location).href);

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((u) => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  url.hash = ''; url.search = '';
  if (e.request.method !== 'GET' || !FILES.includes(url.href)) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(url.href)).then((hit) => hit ?? fetch(e.request)));
});
