import { withIcon } from '../../ui/icons.js';
import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { createRecord, save } from '../../db/schema.js';
import { METERS } from '../../audio/meter.js';
import { importControl } from '../../import/control.js';
import { read, addToList, indexPdfs } from './library.js';
import { searchSongs } from './search.js';

const field = (text, control) => el('label', { className: 'field' }, el('span', { textContent: text }), control);
const option = (value, textContent) => el('option', { value, textContent });

// Dal hozzáadása egy set listhez: keresés, importálás vagy új dal.
export function createSongPicker(store, listId, onAdded) {
  const status = el('p', { role: 'status' });
  const fail = () => { status.textContent = t('A művelet nem sikerült (helyi adattár).'); };
  let songs = [], versions = [];

  const query = el('input', { type: 'search', placeholder: t('Keresés a meglévő dalok között') , ariaLabel: t('Keresés a meglévő dalok között') });
  const check = (text) => {
    const input = el('input', { type: 'checkbox', checked: true, onchange: () => draw() });
    return [input, el('label', { className: 'check' }, input, el('span', { textContent: text }))];
  };
  const [byTitle, titleLabel] = check(t('Cím alapján'));
  const [byContent, contentLabel] = check(t('Tartalom alapján'));
  const results = el('ul', { className: 'results' });

  function draw() {
    const found = searchSongs(songs, versions, query.value, { title: byTitle.checked, content: byContent.checked });
    results.replaceChildren(...(found.length ? found.map(({ song, snippet }) => {
      const add = el('button', { type: 'button', className: 'chip', textContent: '+', ariaLabel: `${t('Hozzáadás')}: ${song.title}` });
      withIcon(add);
      add.onclick = () => addToList(store, listId, song).then(done, fail);
      return el('li', {}, el('span', {}, el('b', { textContent: song.title }), el('small', { textContent: snippet })), add);
    }) : [el('li', { textContent: t('Nincs találat.') })]));
  }
  async function load() {
    [songs, versions] = await Promise.all([read(store, 'songs'), read(store, 'chartVersions')]);
    draw();
  }
  async function done() {
    status.textContent = t('Hozzáadva.');
    await load();
    onAdded();
  }
  query.oninput = draw;

  const name = el('input', { maxLength: 100, required: true });
  const bpm = el('input', { type: 'number', min: 30, max: 300, value: 100, required: true });
  const meter = el('select', {}, ...Object.keys(METERS).map((m) => option(m, m)));
  meter.value = '4/4';
  const unit = el('select', {}, option('none', t('Folyamatos')), option('bars', t('Ütem')), option('min', t('Perc')));
  const value = el('input', { type: 'number', min: 1, max: 999, value: 4, required: true });
  const form = el('form', {}, field(t('Cím'), name), field(t('Tempó (BPM)'), bpm), field(t('Ütemmutató'), meter),
    field(t('Időtartam'), unit), field(t('Hossz (ütem vagy perc)'), value), withIcon(el('button', { className: 'btn', textContent: t('Hozzáadás') })));
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!name.value.trim()) { status.textContent = t('Adj címet a dalnak.'); return; }
    try {
      const song = await save(store.db, 'songs', createRecord({ title: name.value.trim(), bpm: Number(bpm.value), meter: meter.value }, store.ctx));
      await addToList(store, listId, song, { duration: { unit: unit.value, value: Number(value.value) } });
      name.value = '';
      await done();
    } catch { fail(); }
  };

  load().then(() => indexPdfs(store)).then((changed) => changed && load()).catch(fail);
  return el('div', { className: 'picker' }, query, el('div', { className: 'checks' }, titleLabel, contentLabel),
    el('small', { textContent: t('Ötvonalas kottában hangokra kereshetsz, pl. C D E.') }), results, status,
    importControl(store, listId, () => { load().catch(fail); onAdded(); }),
    el('details', {}, withIcon(el('summary', { textContent: t('Új dal') })), form));
}
