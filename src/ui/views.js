import { el } from './dom.js';
import { createBackupPanel } from '../features/backup/panel.js';
import { createChartsView } from '../features/charts/view.js';
import { createSetListView } from '../features/setlist/view.js';
import { createMetronomeView } from '../features/metronome/view.js';
import { createTunerView } from '../features/tuner/view.js';

export const routes = [
  { id: 'tuner', label: 'Hangoló', view: createTunerView },
  { id: 'setlists', label: 'Set listek', view: createSetListView },
  { id: 'metronome', label: 'Metronóm', view: createMetronomeView },
  { id: 'charts', label: 'Kották', view: createChartsView },
  { id: 'settings', label: 'Beállítás', view: (app) => {
    const status = el('p', { role: 'status', textContent: app.dbError ?? '' });
    const button = (text, onclick) => el('button', { type: 'button', className: 'btn', textContent: text, onclick });
    return [
      el('h1', { textContent: 'Beállítás' }),
      el('div', { className: 'panel glass' },
        button('Téma váltása', app.toggleTheme),
        button('Alkalmazás telepítése', async () => { status.textContent = await app.install(); }),
        button('Adatok tartós tárolása', async () => { status.textContent = await app.persist(); }),
        status),
      createBackupPanel(app),
    ];
  } },
];
