import { t } from '../../i18n.js';
import { el } from '../../ui/dom.js';
import { setLabel } from '../../ui/icons.js';
import { openModal } from '../../ui/modal.js';

// Több elem kijelölése. A kijelölés az újrarajzolások között is megmarad.
// Fent egy halk „Mind kijelölése” sor, a műveletek alul lebegő sávban jelennek meg.
// actions: { remove(ids), removeText, createList(name, ids), share(ids) }
export function createSelection() {
  const chosen = new Set();
  let ids = [], actions = null, boxes = [], armed = false;
  const all = el('input', { type: 'checkbox' });
  const count = el('span');
  const status = el('p', { role: 'status' });
  const picked = () => ids.filter((id) => chosen.has(id)); // a lista sorrendjében
  const fail = () => { status.textContent = t('A művelet nem sikerült (helyi adattár).'); };

  const action = (onclick) => el('button', { type: 'button', className: 'dock-btn', onclick });
  const create = action(() => {
    const name = el('input', { maxLength: 60, placeholder: t('Az új set list neve'), ariaLabel: t('Az új set list neve') });
    const form = el('form', {}, name, el('button', { className: 'btn', textContent: t('Létrehozás') }));
    const modal = openModal(t('Set list ebből'), form);
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!name.value.trim()) { name.focus(); return; }
      modal.close();
      try { await actions.createList(name.value.trim(), picked()); chosen.clear(); update(); } catch { fail(); }
    };
  });
  const share = action(() => actions.share(picked()));
  const remove = action(async () => {
    if (!armed) { armed = true; setLabel(remove, 'trash', t('Biztosan törlöd?')); remove.classList.add('armed'); return; }
    try { await actions.remove(picked()); chosen.clear(); update(); } catch { fail(); }
  });
  const dock = el('div', { className: 'dock glass', role: 'toolbar' }, create, share, remove);
  const bar = el('div', { className: 'selection' }, el('label', { className: 'check' }, all, count), status, dock);

  function update() {
    const n = picked().length;
    armed = false;
    setLabel(create, 'list', t('Set list'));
    setLabel(share, 'share', t('Megosztás'));
    setLabel(remove, 'trash', actions?.removeText ?? t('Törlés'));
    remove.classList.remove('armed');
    bar.hidden = !ids.length;
    dock.hidden = !n;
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
