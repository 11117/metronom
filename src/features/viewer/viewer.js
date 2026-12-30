import { setLabel, iconOnly, withIcon } from '../../ui/icons.js';
import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { createRecord, save, list } from '../../db/schema.js';
import { renderChart } from '../charts/render.js';
import { listItems, updateItem } from '../setlist/library.js';
import { contentHash, eraseAt } from './strokes.js';
import { createPlayer } from './player.js';
import { GAP, pageBoxes, offsetOfStored, offsetOfShown } from './layout.js';
import { onSwipe } from './swipe.js';
import { onPinch } from './pinch.js';

const NS = 'http://www.w3.org/2000/svg';
const COLORS = [['#e5484d', t('Piros')], ['#2563eb', t('Kék')], ['#16803c', t('Zöld')], ['#111111', t('Fekete')]];
let queue = Promise.resolve();

// listId esetén a set list dalai, különben a teljes kottatár lapozható
export async function openViewer(store, { listId = null, index: start = 0, songId = null, versionId = null, onClose } = {}) {
  const { db, ctx } = store;
  let entries = [], index = start, version, note, mode = 'view', color = COLORS[0][0], zoom = 1, height = 1, live = null, penSeen = false;
  let width = 1000, boxes = [], two = false;
  try { two = localStorage.getItem('zenesz-two-pages') === '1'; } catch { /* privát mód */ }
  const button = (textContent, onclick) => withIcon(el('button', { type: 'button', className: 'tool', textContent, onclick }));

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
  const player = createPlayer(store, listId, {
    step: (by) => step(by),
    jump: (at) => go(at),
    changed: () => reload().catch(fail),
  });

  const spread = setLabel(button('', () => {
    two = !two;
    try { localStorage.setItem('zenesz-two-pages', two ? '1' : '0'); } catch { /* privát mód */ }
    arrange();
    fit();
    scroller.scrollTo(0, 0);
  }), 'columns', t('2 oldal'));
  spread.hidden = true;
  // a sávok elrejtése nem változtat a nagyításon
  const bare = (on) => dialog.classList.toggle('bare', on);
  const hide = iconOnly(button('', () => bare(true)), 'expand', t('Elrejtés'));
  hide.classList.add('hide-bars');
  const reveal = iconOnly(button('', () => bare(false)), 'collapse', t('Sávok'));
  reveal.classList.add('reveal');

  const dialog = el('dialog', { className: 'viewer' },
    el('div', { className: 'bar head' }, button(t('Bezárás'), () => dialog.close()), title, select, hide),
    el('div', { className: 'bar' }, spread, button('−', () => scale(zoom / 1.2)), button('+', () => scale(zoom * 1.2)),
      button(t('Illesztés'), () => fit()), pen, rubber, colors,
      button(t('Visszavonás'), () => { if (note?.strokes.length) { note.strokes.pop(); paint(); persist(); } }), status),
    scroller, player.drawer, player.footer, reveal);

  // egy vagy két oszlop (csak többoldalas PDF-nél), és a rajzréteg mérete
  function arrange() {
    const canvases = [...page.querySelectorAll('.pdf canvas')];
    const both = two && canvases.length > 1;
    spread.hidden = canvases.length < 2;
    spread.ariaPressed = String(two);
    sheet.classList.toggle('two', both);
    width = both ? 2000 + GAP : 1000;
    boxes = both ? pageBoxes(canvases.map((c) => ({ left: c.offsetLeft, top: c.offsetTop, height: c.offsetHeight }))) : [];
    height = Math.max(page.offsetHeight, both ? 0 : 1400);
    ink.setAttribute('viewBox', `0 0 ${width} ${height}`);
    ink.style.width = `${width}px`;
    ink.style.height = `${height}px`;
    paint();
  }

  function scale(value) {
    zoom = Math.min(3, Math.max(0.1, value));
    sheet.style.transform = `scale(${zoom})`;
    sizer.style.width = `${width * zoom}px`;
    sizer.style.height = `${height * zoom}px`;
  }
  const fit = () => scale(scroller.clientWidth / width);

  function polyline(stroke) {
    const { dx, dy } = offsetOfStored(boxes, stroke.points[0][1]);
    const line = document.createElementNS(NS, 'polyline');
    const pressure = stroke.points.reduce((a, p) => a + p[2], 0) / stroke.points.length;
    line.setAttribute('points', stroke.points.map(([x, y]) => `${(x + dx) * 1000},${(y + dy) * 1000}`).join(' '));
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
    const unit = box.width * 1000 / width; // x és y is a lapszélességhez arányított
    return [(e.clientX - box.left) / unit, (e.clientY - box.top) / unit, e.pointerType === 'pen' ? e.pressure : 0.5];
  };
  // képernyőpont -> tárolt koordináta (a vonal kezdőlapja szerint)
  const stored = ([x, y, pressure]) => [x - live.offset.dx, y - live.offset.dy, pressure];
  const erase = (e) => {
    const [sx, sy] = point(e);
    const { dx, dy } = offsetOfShown(boxes, sx, sy);
    const x = sx - dx, y = sy - dy;
    const rest = eraseAt(note.strokes, x, y);
    if (rest.length !== note.strokes.length) { note.strokes = rest; paint(); live.changed = true; }
  };
  ink.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'pen') penSeen = true;
    // tenyér-elutasítás: ha már volt toll, az érintés nem rajzol
    if (mode === 'view' || !note || live || e.button > 0 || (penSeen && e.pointerType === 'touch')) return;
    ink.setPointerCapture(e.pointerId);
    live = { id: e.pointerId, changed: false, pen: e.pointerType === 'pen' };
    if (mode === 'erase') { erase(e); return; }
    const first = point(e);
    live.offset = offsetOfShown(boxes, first[0], first[1]);
    live.stroke = { color, points: [stored(first)] };
    live.node = polyline(live.stroke);
    ink.append(live.node);
  });
  ink.addEventListener('pointermove', (e) => {
    if (live?.id !== e.pointerId) return;
    if (!live.stroke) { erase(e); return; }
    live.stroke.points.push(stored(point(e)));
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

  let loads = 0;
  async function load(wanted) {
    const mine = ++loads;
    const entry = entries[index];
    player.show(entries, index);
    if (!entry) {
      title.textContent = t('Még nincs dal');
      version = note = null;
      select.hidden = true;
      page.replaceChildren();
      arrange();
      return;
    }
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
    if (mine !== loads) return; // közben továbbléptek
    version = next;
    select.replaceChildren(...versions.map((v) => el('option', { value: v.id, textContent: v.label })));
    select.hidden = !version;
    const chart = version ? renderChart(version, { save: false }) : el('p', { textContent: t('Ehhez a dalhoz még nincs kotta. A Kották oldalon adhatsz hozzá.') });
    page.replaceChildren(chart);
    ink.replaceChildren();
    await chart.ready; // PDF: meg kell várni a lapok méretét, különben a rajzréteg rövid lenne
    if (mine !== loads) return;
    if (version) {
      select.value = version.id;
      if (wanted) {
        entry.versionId = wanted;
        if (entry.item) updateItem(store, entry.item.id, { chartVersionId: wanted }).catch(fail);
      }
      const hash = contentHash(version.content);
      note = stored ?? createRecord({ chartVersionId: version.id, page: 0, strokes: [], contentHash: hash }, ctx);
      if (note.strokes.length && note.contentHash !== hash) status.textContent = t('A kotta változott: a jegyzetek elcsúszhattak.');
      else note.contentHash = hash;
    }
    arrange();
    scroller.scrollTo(0, 0);
    fit();
  }
  const fail = () => { status.textContent = t('A betöltés nem sikerült.'); };
  function go(next) {
    if (next < 0 || next >= entries.length || next === index) return;
    index = next;
    player.cue(entries[index], true);
    load().catch(fail);
  }
  const step = (by) => go(index + by);

  // két ujj: a megkezdett vonal eldobása, hogy a csípés ne rajzoljon
  function cancelStroke() {
    if (!live || live.pen) return;
    if (live.changed) persist();
    live = null;
    paint();
  }

  async function readEntries() {
    const songs = await list(db, 'songs', ctx.workspaceId);
    if (!listId) {
      return songs.sort((a, b) => a.title.localeCompare(b.title, 'hu'))
        .map((song) => ({ song, item: null, title: song.title, songId: song.id, versionId: song.id === songId ? versionId : null }));
    }
    return (await listItems(store, listId)).map((item) => {
      const song = songs.find((s) => s.id === item.songId);
      return { song, item, title: song?.title ?? t('(törölt dal)'), songId: item.songId, versionId: item.chartVersionId };
    });
  }
  // szerkesztés, átrendezés, hozzáadás után: ugyanazon a dalon maradunk
  async function reload() {
    const before = entries[index];
    const key = (e) => e?.item?.id ?? e?.songId;
    entries = await readEntries();
    const found = entries.findIndex((e) => key(e) === key(before));
    index = found >= 0 ? found : Math.max(0, Math.min(index, entries.length - 1));
    const now = entries[index];
    if (found < 0 || !before) { player.cue(now); await load(); return; }
    now.versionId ??= before.versionId;
    title.textContent = now.title;
    player.show(entries, index);
    player.cue(now);
  }

  // lapozópedál: először görget, a lap szélén dalt vált
  dialog.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: -1, PageUp: -1, ArrowRight: 1, PageDown: 1 }[e.key];
    if (!by || e.target.closest('select, input, textarea')) return;
    e.preventDefault();
    e.stopPropagation();
    const content = page.offsetHeight * zoom;
    const more = by > 0 ? scroller.scrollTop + scroller.clientHeight < content - 4 : scroller.scrollTop > 4;
    if (more) scroller.scrollBy({ top: by * scroller.clientHeight * 0.8 });
    else step(by);
  });

  onSwipe(scroller, () => mode === 'view' && (window.visualViewport?.scale ?? 1) <= 1.01, step);
  onPinch(scroller, { zoom: () => zoom, scale }, cancelStroke);
  // csak elforgatáskor / szélességváltozáskor igazít újra
  let windowWidth = innerWidth;
  const resized = () => { if (innerWidth !== windowWidth) { windowWidth = innerWidth; fit(); } };
  addEventListener('resize', resized);
  const close = () => dialog.close();
  addEventListener('hashchange', close);
  dialog.addEventListener('close', () => {
    player.destroy();
    removeEventListener('hashchange', close);
    removeEventListener('resize', resized);
    dialog.remove();
    onClose?.(index);
  });
  document.body.append(dialog);
  dialog.showModal();
  try {
    await queue;
    entries = await readEntries();
    if (!listId) index = Math.max(0, entries.findIndex((e) => e.songId === songId));
    player.cue(entries[index]);
    await load();
  } catch { fail(); }
  fit();
}
