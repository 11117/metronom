import { t, lang } from './i18n.js';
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
    if (!installEvent) return t('Ha még nincs telepítve: a böngésző menüjében válaszd a „Telepítés” vagy „Főképernyőhöz adás” pontot (iPhone-on a Megosztás gomb alatt).');
    installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    installEvent = null;
    return outcome === 'accepted' ? t('Telepítve.') : t('A telepítés elmaradt.');
  },
  async persist() {
    const ok = await navigator.storage?.persist?.();
    return ok ? t('A tárolás tartós.') : t('A böngésző most nem adott tartós tárolást.');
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
const svgNode = (tag, attrs) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};
// egyszerűsített, saját rajzolású zászlók
function flag(code) {
  const svg = svgNode('svg', { viewBox: '0 0 30 20', class: 'flag', 'aria-hidden': 'true' });
  const rect = (x, y, width, height, fill) => svg.append(svgNode('rect', { x, y, width, height, fill }));
  const rows = (...c) => c.forEach((f, i) => rect(0, i * 20 / c.length, 30, 20 / c.length, f));
  const cols = (...c) => c.forEach((f, i) => rect(i * 10, 0, 10, 20, f));
  if (code === 'hu') rows('#ce2939', '#fff', '#477050');
  else if (code === 'de') rows('#111', '#d00', '#fc0');
  else if (code === 'fr') cols('#0055a4', '#fff', '#ef4135');
  else if (code === 'pl') rows('#fff', '#dc143c');
  else if (code === 'it') cols('#009246', '#fff', '#ce2b37');
  else if (code === 'sk') { rows('#fff', '#0b4ea2', '#ee1c25'); rect(6, 5, 8, 10, '#ee1c25'); rect(9, 6, 2, 8, '#fff'); rect(7, 8, 6, 2, '#fff'); }
  else if (code === 'es') { rows('#aa151b', '#f1bf00', '#f1bf00', '#aa151b'); }
  else { rect(0, 0, 30, 20, '#012169'); rect(11, 0, 8, 20, '#fff'); rect(0, 6, 30, 8, '#fff'); rect(13, 0, 4, 20, '#c8102e'); rect(0, 8, 30, 4, '#c8102e'); }
  return svg;
}
const globe = svgNode('svg', { viewBox: '0 0 24 24', class: 'globe', 'aria-hidden': 'true' });
globe.append(svgNode('path', { d: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18' }));
$('#lang').append(globe, flag(lang), el('span', { textContent: 'Language', lang: 'en' }));
$('#lang').onclick = () => {
  if (location.hash === '#/settings/language') $('#language')?.scrollIntoView({ block: 'center' });
  else location.hash = '#/settings/language';
};
document.documentElement.lang = lang;
$('#update').textContent = t('Frissítés');
$('.nav').ariaLabel = t('Fő menü');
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
  app.dbError = t('A helyi adattár nem érhető el (például privát módban).');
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
