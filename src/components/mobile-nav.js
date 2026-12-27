// Navigation mobile façon iOS : barre d'onglets (5 max, libellés courts, icônes au trait) + feuille « Plus » en listes groupées.
// Principes (Apple HIG) : navigation principale en bas, cibles ≥ 44 pt, libellés d'un mot, feuilles modales pour les tâches secondaires.
import { esc } from '../lib/escape-html.js';
import { icon } from './icons.js';
import { MOBILE_TABS, VIEW_ICONS } from '../config/navigation.config.js';

export function tabBarMarkup(activeView) {
  const main = MOBILE_TABS.map(([view, label]) => `<button type="button" data-view="${esc(view)}" class="tab${activeView === view ? ' active' : ''}"${activeView === view ? ' aria-current="page"' : ''}>${icon(VIEW_ICONS[view], 24)}<span>${esc(label)}</span></button>`).join('');
  const moreActive = !MOBILE_TABS.some(([view]) => view === activeView);
  return `<nav class="tabbar" aria-label="Navigation principale">${main}<button type="button" class="tab${moreActive ? ' active' : ''}" id="open-more" aria-haspopup="dialog">${icon('more', 24)}<span>Plus</span></button></nav>`;
}

// Feuille « Plus » : tout ce qui n'est pas dans les onglets. onNavigate(view | 'role:<id>'), onLogout().
export function openMoreSheet({ groups, activeView, onNavigate, onLogout }) {
  document.querySelector('.sheet-backdrop')?.remove();
  const row = item => `<button type="button" class="sheet-row${activeView === item.view ? ' current' : ''}" data-go="${esc(item.view)}"><span class="icon-tile">${icon(item.icon, 20)}</span><span>${esc(item.label)}</span>${icon('chevron', 16)}</button>`;
  const tabs = MOBILE_TABS.map(([view]) => view);
  const list = [...groups, { label: 'Compte', items: [{ view: 'Mon profil', label: 'Mon profil', icon: 'person' }] }]
    .map(group => ({ ...group, items: group.items.filter(item => !tabs.includes(item.view)) })).filter(group => group.items.length);
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Plus"><div class="sheet-grabber" aria-hidden="true"></div><div class="sheet-scroll">
    ${list.map(group => `<section class="sheet-group">${group.label ? `<h3>${esc(group.label)}</h3>` : ''}<div>${group.items.map(row).join('')}</div></section>`).join('')}
    <section class="sheet-group"><div><button type="button" class="sheet-row danger" data-logout><span>Déconnexion</span></button></div></section></div></div>`;
  document.body.append(backdrop);
  const sheet = backdrop.querySelector('.sheet');
  const close = () => { backdrop.classList.add('closing'); setTimeout(() => backdrop.remove(), 200); document.removeEventListener('keydown', onKey); };
  const onKey = event => { if (event.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  backdrop.addEventListener('click', event => {
    if (event.target === backdrop) return close();
    const go = event.target.closest('[data-go]');
    if (go) { close(); onNavigate(go.dataset.go); }
    else if (event.target.closest('[data-logout]')) { close(); onLogout(); }
  });
  enableSheetDrag(sheet, backdrop, close, { anywhere: true });
  sheet.querySelector('.sheet-row')?.focus({ preventScroll: true });
}

// Glisser vers le bas depuis la poignée / le haut de la feuille la ferme (geste iOS).
export function enableSheetDrag(sheet, backdrop, close, { anywhere = false } = {}) {
  let startY = null, dy = 0;
  sheet.addEventListener('touchstart', event => {
    const scroller = sheet.querySelector('.sheet-scroll') || sheet;
    const inHandle = event.touches[0].clientY - sheet.getBoundingClientRect().top < 56;
    startY = scroller.scrollTop <= 0 && (inHandle || anywhere) ? event.touches[0].clientY : null;
    dy = 0; sheet.style.transition = 'none';
  }, { passive: true });
  sheet.addEventListener('touchmove', event => {
    if (startY === null) return;
    dy = Math.max(0, event.touches[0].clientY - startY);
    if (dy > 0) sheet.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  sheet.addEventListener('touchend', () => {
    if (startY === null) return;
    sheet.style.transition = '';
    if (dy > 110) close(); else sheet.style.transform = '';
    startY = null;
  });
}
