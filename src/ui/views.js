import { withIcon } from './icons.js';
import { t, lang, setLanguage, LANGUAGES } from '../i18n.js';
import { el } from './dom.js';
import { createBackupPanel } from '../features/backup/panel.js';
import { createChartsView } from '../features/charts/view.js';
import { createSetListView } from '../features/setlist/view.js';
import { createMetronomeView } from '../features/metronome/view.js';
import { createTunerView } from '../features/tuner/view.js';

export const routes = [
  { id: 'tuner', label: t('Hangoló'), view: createTunerView },
  { id: 'setlists', label: t('Set listek'), view: createSetListView },
  { id: 'metronome', label: t('Metronóm'), view: createMetronomeView },
  { id: 'charts', label: t('Kották'), view: createChartsView },
  { id: 'settings', label: t('Beállítás'), view: (app, param) => {
    const status = el('p', { role: 'status', textContent: app.dbError ?? '' });
    const button = (text, onclick) => withIcon(el('button', { type: 'button', className: 'btn', textContent: text, onclick }));
    const select = el('select', { id: 'language-select', onchange: () => setLanguage(select.value) },
      ...Object.entries(LANGUAGES).map(([value, textContent]) => el('option', { value, textContent })));
    select.value = lang;
    const language = el('div', { className: 'panel glass', id: 'language' },
      el('label', { className: 'field' }, el('span', { textContent: t('Nyelv') }), select),
      el('p', { textContent: t('Megnyitáskor mindig a készülék nyelve érvényes.') }));
    if (param === 'language') setTimeout(() => language.scrollIntoView({ block: 'center' }), 0);
    return [
      el('h1', { textContent: t('Beállítás') }),
      language,
      el('div', { className: 'panel glass' },
        button(t('Téma váltása'), app.toggleTheme),
        button(t('Alkalmazás telepítése'), async () => { status.textContent = await app.install(); }),
        button(t('Adatok tartós tárolása'), async () => { status.textContent = await app.persist(); }),
        status),
      createBackupPanel(app),
    ];
  } },
];
