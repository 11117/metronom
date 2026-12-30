import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { withIcon } from '../../ui/icons.js';

const button = (textContent, onclick, className = 'btn') => withIcon(el('button', { type: 'button', className, textContent, onclick }));

// Több elem kijelölése. A kijelölés az újrarajzolások között is megmarad.
// actions: { remove(ids), removeText, createList(name, ids), share(ids) }
export function createSelection() {
  const chosen = new Set();
  let ids = [], actions = null, boxes = [];
  const all = el('input', { type: 'checkbox' });
  const count = el('span');
  const name = el('input', { placeholder: t('Az új set list neve'), ariaLabel: t('Az új set list neve'), maxLength: 60 });
  const status = el('p', { role: 'status' });
  const picked = () => ids.filter((id) => chosen.has(id)); // a lista sorrendjében
  const fail = () => { status.textContent = t('A művelet nem sikerült (helyi adattár).'); };

  let armed = false;
  const remove = button('', async () => {
    if (!armed) { armed = true; remove.textContent = t('Biztosan törlöd?'); return; }
    try { await actions.remove(picked()); chosen.clear(); update(); } catch { fail(); }
  }, 'btn ghost');
  const create = button(t('Set list ebből'), async () => {
    if (!name.value.trim()) { status.textContent = t('Adj nevet a set listnek.'); name.focus(); return; }
    try { await actions.createList(name.value.trim(), picked()); name.value = ''; chosen.clear(); update(); } catch { fail(); }
  });
  const share = button(t('Megosztás'), () => actions.share(picked()));
  const tools = el('div', {}, name, el('div', { className: 'chips' }, create, share, remove));
  const bar = el('div', { className: 'panel glass selection' },
    el('label', { className: 'check' }, all, count), tools, status);

  function update() {
    const n = picked().length;
    armed = false;
    remove.textContent = actions?.removeText ?? t('Törlés');
    withIcon(remove);
    bar.hidden = !ids.length;
    tools.hidden = !n;
    all.checked = n > 0 && n === ids.length;
    all.indeterminate = n > 0 && n < ids.length;
    count.textContent = n ? t('{n} kijelölve', { n }) : t('Mind kijelölése');
    boxes.forEach(([box, id]) => { box.checked = chosen.has(id); });
  }
  all.onchange = () => { ids.forEach((id) => (all.checked ? chosen.add(id) : chosen.delete(id))); status.textContent = ''; update(); };

  return {
    bar,
    // minden újrarajzolás elején
    reset(nextIds, nextActions) {
      ids = nextIds;
      actions = nextActions;
      boxes = [];
      for (const id of [...chosen]) if (!ids.includes(id)) chosen.delete(id);
      update();
    },
    box(id, label) {
      const box = el('input', { type: 'checkbox', checked: chosen.has(id), ariaLabel: `${t('Kijelölés')}: ${label}` });
      box.onchange = () => { box.checked ? chosen.add(id) : chosen.delete(id); status.textContent = ''; update(); };
      boxes.push([box, id]);
      return el('label', { className: 'pickbox' }, box);
    },
  };
}
