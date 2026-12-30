import { startRouter } from './router.js';
import { routes } from './ui/views.js';
import { el } from './ui/dom.js';
import { openDatabase, ensureDefaults } from './db/schema.js';

import { loadMetronome } from './features/metronome/store.js';

const $ = (s) => document.querySelector(s);
const themeColor = $('meta[name="theme-color"]');
let installEvent = null;

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeColor.content = theme === 'light' ? '#f4f3f8' : '#0a0b12';
  try { localStorage.setItem('zenesz-theme', theme); } catch { /* privát mód */ }
}
let stored = null;
try { stored = localStorage.getItem('zenesz-theme'); } catch { /* privát mód */ }
setTheme(stored ?? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));

const app = {
  dbError: null,
  toggleTheme: () => setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'),
  async install() {
    if (!installEvent) return 'Ha még nincs telepítve: a böngésző menüjében válaszd a „Telepítés” vagy „Főképernyőhöz adás” pontot (iPhone-on a Megosztás gomb alatt).';
    installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    installEvent = null;
    return outcome === 'accepted' ? 'Telepítve.' : 'A telepítés elmaradt.';
  },
  async persist() {
    const ok = await navigator.storage?.persist?.();
    return ok ? 'A tárolás tartós.' : 'A böngésző most nem adott tartós tárolást.';
  },
};


addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; });

const ICONS = {
  tuner: 'M4 17a8 8 0 1 1 16 0M12 17l4-6',
  setlists: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  metronome: 'M9 3h6l4 18H5zM12 15l5-9M6.5 15h11',
  charts: 'M9 18V5l10-2v13M9 18a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M19 16a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
};
function icon(id) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', ICONS[id]);
  svg.append(path);
  return svg;
}
$('.nav').append(...routes.map((r) => el('a', { href: `#/${r.id}` }, icon(r.id), el('span', { textContent: r.label }))));
app.dbReady = openDatabase().then(async (db) => ({ db, ctx: await ensureDefaults(db) }));
let leave = null;
startRouter(routes, (route, param) => {
  leave?.();
  $('#title').textContent = route.label;
  document.title = `${route.label} – Zenész`;
  for (const a of $('.nav').children) {
    if (a.hash === `#/${route.id}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  const view = route.view(app, param); // tömb vagy { nodes, leave }
  leave = view.leave ?? null;
  $('#view').replaceChildren(...(view.nodes ?? view));
  scrollTo(0, 0);
});

app.dbReady.then(({ db }) => loadMetronome(db)).catch(() => {
  app.dbError = 'A helyi adattár nem érhető el (például privát módban).';
});

if ('serviceWorker' in navigator) {
  let reloadRequested = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloadRequested) location.reload(); });
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const offer = (worker) => {
      const button = $('#update');
      button.hidden = false;
      button.onclick = () => { reloadRequested = true; worker.postMessage('skipWaiting'); };
    };
    if (reg.waiting) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(worker);
      });
    });
  }).catch((e) => console.warn('Service Worker:', e));
}
