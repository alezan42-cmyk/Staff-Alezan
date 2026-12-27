import { esc } from '../lib/escape-html.js';
import { icon } from './icons.js';
import { searchItems } from '../lib/search.js';

export const searchButtonMarkup = () => `<button type="button" class="search-pill" id="open-search" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">${icon('search', 18)}<span>Rechercher</span><kbd aria-hidden="true">Ctrl K</kbd></button>`;

// items : [{ group, title, text, meta, icon, quick, run }]
export function openSearch(items) {
  if (document.querySelector('.search-dialog')) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'search-dialog';
  dialog.setAttribute('aria-label', 'Rechercher');
  dialog.innerHTML = `<div class="search-head">${icon('search', 20)}<input type="search" role="combobox" aria-expanded="true" aria-controls="search-results" aria-label="Rechercher" placeholder="Tâche, événement, scout, document…" autocomplete="off" spellcheck="false" enterkeyhint="go"><button type="button" class="text-button" data-close>Fermer</button></div><div class="search-results" id="search-results" role="listbox" aria-label="Résultats"></div>`;
  document.body.append(dialog);
  const input = dialog.querySelector('input'), box = dialog.querySelector('.search-results');
  let found = [], index = 0;
  const mark = () => box.querySelectorAll('[role="option"]').forEach((row, i) => {
    row.setAttribute('aria-selected', String(i === index));
    if (i === index) { input.setAttribute('aria-activedescendant', row.id); row.scrollIntoView({ block: 'nearest' }); }
  });
  const show = () => {
    const matches = searchItems(items, input.value), groups = [...new Set(matches.map(item => item.group))];
    found = groups.flatMap(group => matches.filter(item => item.group === group));
    index = 0;
    box.innerHTML = groups.map(group => `<div role="group" aria-label="${esc(group)}"><p class="search-group" aria-hidden="true">${esc(group)}</p>${found.map((item, i) => item.group !== group ? '' : `<div class="search-row" role="option" id="search-${i}" data-index="${i}"><span class="icon-tile">${icon(item.icon, 20)}</span><span class="search-text"><strong>${esc(item.title)}</strong>${item.meta ? `<small>${esc(item.meta)}</small>` : ''}</span></div>`).join('')}</div>`).join('')
      || '<p class="empty">Aucun résultat. Essaie un autre mot : un totem, un titre de tâche ou un lieu.</p>';
    if (!found.length) input.removeAttribute('aria-activedescendant');
    mark();
  };
  const run = i => { const item = found[i]; if (!item) return; dialog.close(); item.run(); };
  input.oninput = show;
  input.onkeydown = event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); if (found.length) { index = (index + (event.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length; mark(); } }
    else if (event.key === 'Escape') { event.preventDefault(); dialog.close(); }
    else if (event.key === 'Enter') { event.preventDefault(); run(index); }
  };
  box.onclick = event => { const row = event.target.closest('[data-index]'); if (row) run(Number(row.dataset.index)); };
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
  dialog.onclose = () => dialog.remove();
  show();
  dialog.showModal();
  input.focus();
}
