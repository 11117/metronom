import { t } from '../i18n.js';
import { setLabel } from './icons.js';
import * as metronome from '../audio/metronome.js';
import { isListening } from '../audio/engine.js';

const WAIT = 30000; // ennyit vár a folyamat vége után
const CHECK = 60000; // ilyen gyakran nézi meg, van-e új verzió

// Folyamatban van: metronóm, hangoló, megnyitott kotta vagy set list.
const busy = () => metronome.isRunning() || isListening()
  || Boolean(document.querySelector('dialog[open]')) || /^#\/setlists\/./.test(location.hash);

let current = null, apply = () => {};

// kézi ellenőrzés a Beállításokból: ha van új verzió, azonnal átvált rá
export async function checkForUpdate() {
  if (!current) return false;
  await current.update();
  const worker = current.installing;
  if (worker) await new Promise((res) => worker.addEventListener('statechange', () => { if (worker.state !== 'installing') res(); }));
  if (!current.waiting) return false;
  apply();
  return true;
}

export function startUpdates(button) {
  if (!('serviceWorker' in navigator)) return;
  let reloadRequested = false, lastBusy = -Infinity;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloadRequested) location.reload(); });
  navigator.serviceWorker.register('./sw.js').then((registration) => {
    if (!registration) return;
    document.body.append(button); // a fejléc elmosása miatt ott nem lehetne a képernyő aljára tenni
    setLabel(button, 'update', t('Új verzió: frissítés'));
    current = registration;
    apply = () => {
      reloadRequested = true;
      registration.waiting?.postMessage('skipWaiting');
    };
    button.onclick = apply;
    const show = () => {
      if (busy()) lastBusy = Date.now();
      const ready = registration.waiting && navigator.serviceWorker.controller;
      button.hidden = !(ready && Date.now() - lastBusy >= WAIT);
    };
    const check = () => {
      if (!document.hidden && navigator.onLine) registration.update().catch(() => {});
    };
    setInterval(show, 1000);
    setInterval(check, CHECK);
    document.addEventListener('visibilitychange', check);
    addEventListener('online', check);
    show();
    check();
  }).catch((e) => console.warn('Service Worker:', e));
}
