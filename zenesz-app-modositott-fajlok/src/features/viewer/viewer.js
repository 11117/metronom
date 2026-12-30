import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { createRecord, save, list } from '../../db/schema.js';
import { renderChart } from '../charts/render.js';
import * as metronome from '../../audio/metronome.js';
import { contentHash, eraseAt } from './strokes.js';

const NS = 'http://www.w3.org/2000/svg';
const COLORS = [['#e5484d', t('Piros')], ['#2563eb', t('Kék')], ['#16803c', t('Zöld')], ['#111111', t('Fekete')]];
let queue = Promise.resolve();

// entries: [{ title, songId, versionId }]
export async function openViewer({ db, ctx }, entries, start = 0, { onStep, onVersion } = {}) {
  let index = start, version, note, mode = 'view', color = COLORS[0][0], zoom = 1, height = 1, live = null, penSeen = false;
  const button = (textContent, onclick) => el('button', { type: 'button', className: 'tool', textContent, onclick });

  const title = el('strong', {});
  const status = el('span', { role: 'status' });
  const select = el('select', { ariaLabel: t('Verzió'), onchange: () => load(select.value) });
  const page = el('div', { className: 'page' });
  const ink = document.createElementNS(NS, 'svg');
  ink.classList.add('ink');
  const sheet = el('div', { className: 'sheet-box' }, page, ink);
  const sizer = el('div', { className: 'sizer' }, sheet);
  const scroller = el('div', { className: 'scroller' }, sizer);

  const setMode = (next) => {
    mode = mode === next ? 'view' : next;
    pen.ariaPressed = String(mode === 'draw');
    rubber.ariaPressed = String(mode === 'erase');
    ink.classList.toggle('active', mode !== 'view');
  };
  const pen = button(t('Rajz'), () => setMode('draw'));
  const rubber = button(t('Radír'), () => setMode('erase'));
  const colors = el('select', { ariaLabel: t('Toll színe'), onchange: () => { color = colors.value; } },
    ...COLORS.map(([value, textContent]) => el('option', { value, textContent })));
  const beat = button('', () => (metronome.isRunning() ? metronome.stop() : metronome.start()));
  const label = () => { beat.textContent = metronome.isRunning() ? t('Metronóm ki') : t('Metronóm be'); };

  const dialog = el('dialog', { className: 'viewer' },
    el('div', { className: 'bar' }, button(t('Bezárás'), () => dialog.close()), title, select),
    el('div', { className: 'bar' }, button('−', () => scale(zoom / 1.2)), button('+', () => scale(zoom * 1.2)),
      button(t('Illesztés'), () => fit()), pen, rubber, colors,
      button(t('Visszavonás'), () => { if (note?.strokes.length) { note.strokes.pop(); paint(); persist(); } }), beat, status),
    scroller);
  if (entries.length > 1) dialog.append(el('div', { className: 'bar' }, button(t('Előző dal'), () => step(-1)), button(t('Következő dal'), () => step(1))));

  function scale(value) {
    zoom = Math.min(3, Math.max(0.25, value));
    sheet.style.transform = `scale(${zoom})`;
    sizer.style.width = `${1000 * zoom}px`;
    sizer.style.height = `${height * zoom}px`;
  }
  const fit = () => scale(scroller.clientWidth / 1000);

  function polyline(stroke) {
    const line = document.createElementNS(NS, 'polyline');
    const pressure = stroke.points.reduce((a, p) => a + p[2], 0) / stroke.points.length;
    line.setAttribute('points', stroke.points.map(([x, y]) => `${x * 1000},${y * 1000}`).join(' '));
    line.setAttribute('stroke', stroke.color);
    line.setAttribute('stroke-width', String(2 + pressure * 5));
    return line;
  }
  const paint = () => ink.replaceChildren(...(note?.strokes ?? []).map(polyline));

  function persist() {
    const record = note;
    queue = queue.then(async () => {
      const { rev, updatedAt } = await save(db, 'annotations', record);
      Object.assign(record, { rev, updatedAt });
      status.textContent = t('Mentve.');
    }).catch(() => { status.textContent = t('A jegyzet mentése nem sikerült.'); });
  }

  const point = (e) => {
    const box = ink.getBoundingClientRect();
    const unit = box.width; // x és y is a szélességhez arányított
    return [(e.clientX - box.left) / unit, (e.clientY - box.top) / unit, e.pointerType === 'pen' ? e.pressure : 0.5];
  };
  const erase = (e) => {
    const [x, y] = point(e);
    const rest = eraseAt(note.strokes, x, y);
    if (rest.length !== note.strokes.length) { note.strokes = rest; paint(); live.changed = true; }
  };
  ink.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'pen') penSeen = true;
    // tenyér-elutasítás: ha már volt toll, az érintés nem rajzol
    if (mode === 'view' || !note || live || e.button > 0 || (penSeen && e.pointerType === 'touch')) return;
    ink.setPointerCapture(e.pointerId);
    live = { id: e.pointerId, changed: false };
    if (mode === 'erase') { erase(e); return; }
    live.stroke = { color, points: [point(e)] };
    live.node = polyline(live.stroke);
    ink.append(live.node);
  });
  ink.addEventListener('pointermove', (e) => {
    if (live?.id !== e.pointerId) return;
    if (!live.stroke) { erase(e); return; }
    live.stroke.points.push(point(e));
    const node = polyline(live.stroke);
    live.node.replaceWith(node);
    live.node = node;
  });
  const finish = (e) => {
    if (live?.id !== e.pointerId) return;
    if (live.stroke) note.strokes.push(live.stroke);
    if (live.stroke || live.changed) persist();
    live = null;
  };
  ink.addEventListener('pointerup', finish);
  ink.addEventListener('pointercancel', finish);

  async function load(wanted) {
    const entry = entries[index];
    title.textContent = entry.title;
    status.textContent = '';
    note = null;
    live = null;
    await queue;
    const read = (name) => list(db, name, ctx.workspaceId);
    const versions = (await read('chartVersions')).filter((v) => v.songId === entry.songId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const next = versions.find((v) => v.id === (wanted ?? entry.versionId)) ?? versions[0];
    const stored = next && (await read('annotations')).find((a) => a.chartVersionId === next.id);
    if (entries[index] !== entry) return; // közben továbbléptek
    version = next;
    select.replaceChildren(...versions.map((v) => el('option', { value: v.id, textContent: v.label })));
    select.hidden = !version;
    page.replaceChildren(version ? renderChart(version) : el('p', { textContent: t('Ehhez a dalhoz még nincs kotta. A Kották oldalon adhatsz hozzá.') }));
    if (version) {
      select.value = version.id;
      if (wanted) { entry.versionId = wanted; onVersion?.(index, wanted); }
      const hash = contentHash(version.content);
      note = stored ?? createRecord({ chartVersionId: version.id, page: 0, strokes: [], contentHash: hash }, ctx);
      if (note.strokes.length && note.contentHash !== hash) status.textContent = t('A kotta változott: a jegyzetek elcsúszhattak.');
      else note.contentHash = hash;
    }
    height = Math.max(page.offsetHeight, 1400);
    ink.setAttribute('viewBox', `0 0 1000 ${height}`);
    ink.style.height = `${height}px`;
    paint();
    scroller.scrollTo(0, 0);
    scale(zoom);
  }
  const fail = () => { status.textContent = t('A betöltés nem sikerült.'); };
  function step(by) {
    const next = index + by;
    if (next < 0 || next >= entries.length) return;
    index = next;
    onStep?.(by);
    load().catch(fail);
  }

  // lapozópedál: először görget, a lap szélén dalt vált
  dialog.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: -1, PageUp: -1, ArrowRight: 1, PageDown: 1 }[e.key];
    if (!by || e.target.closest('select')) return;
    e.preventDefault();
    e.stopPropagation();
    const content = page.offsetHeight * zoom;
    const more = by > 0 ? scroller.scrollTop + scroller.clientHeight < content - 4 : scroller.scrollTop > 4;
    if (more) scroller.scrollBy({ top: by * scroller.clientHeight * 0.8 });
    else step(by);
  });

  const unsubscribe = metronome.subscribe((e) => { if (e.type !== 'beat') label(); });
  const close = () => dialog.close();
  addEventListener('hashchange', close);
  dialog.addEventListener('close', () => { unsubscribe(); removeEventListener('hashchange', close); dialog.remove(); });
  label();
  document.body.append(dialog);
  dialog.showModal();
  await load().catch(fail);
  fit();
}
