// Navigation mobile façon iOS : barre d'onglets (5 max, libellés courts, icônes au trait) + feuille « Plus » en listes groupées.
// Principes (Apple HIG) : navigation principale en bas, cibles ≥ 44 pt, libellés d'un mot, feuilles modales pour les tâches secondaires.
import { esc } from '../lib/escape-html.js';

const svg = body => `<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
export const ICONS = {
  home: svg('<path d="M3.5 11.2 12 4l8.5 7.2"/><path d="M5.8 9.8v9.7h12.4V9.8"/><path d="M10 19.5v-5h4v5"/>'),
  tasks: svg('<circle cx="12" cy="12" r="8.8"/><path d="m8.3 12.4 2.7 2.7 4.8-5.3"/>'),
  calendar: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="3.2"/><path d="M3.5 10h17M8 3.2v3.6M16 3.2v3.6"/>'),
  team: svg('<circle cx="9" cy="8.5" r="3.1"/><path d="M3.2 19.2c.5-3.3 2.8-4.9 5.8-4.9s5.3 1.6 5.8 4.9"/><circle cx="17.2" cy="9.4" r="2.4"/><path d="M16.6 14.5c2.3.1 3.9 1.5 4.3 4.3"/>'),
  more: svg('<circle cx="12" cy="12" r="8.8"/><circle cx="8" cy="12" r=".6" fill="currentColor"/><circle cx="12" cy="12" r=".6" fill="currentColor"/><circle cx="16" cy="12" r=".6" fill="currentColor"/>')
};
const chevron = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';

export const TABS = [['Accueil', 'Accueil', 'home'], ['Mes tâches', 'Tâches', 'tasks'], ['Calendrier', 'Agenda', 'calendar'], ['Équipe', 'Équipe', 'team']];

export function tabBarMarkup(activeView) {
  const main = TABS.map(([view, label, icon]) => `<button type="button" data-view="${esc(view)}" class="tab${activeView === view ? ' active' : ''}"${activeView === view ? ' aria-current="page"' : ''}>${ICONS[icon]}<span>${esc(label)}</span></button>`).join('');
  const moreActive = !TABS.some(([view]) => view === activeView);
  return `<nav class="tabbar" aria-label="Navigation principale">${main}<button type="button" class="tab${moreActive ? ' active' : ''}" id="open-more" aria-haspopup="dialog">${ICONS.more}<span>Plus</span></button></nav>`;
}

// Feuille « Plus » : listes groupées (comme Réglages iOS). onNavigate(view | 'role:<id>'), onLogout().
export function openMoreSheet({ roles, activeView, isWebDeveloper, onNavigate, onLogout }) {
  document.querySelector('.sheet-backdrop')?.remove();
  const row = (attrs, label, current) => `<button type="button" class="sheet-row${current ? ' current' : ''}" ${attrs}><span>${esc(label)}</span>${chevron}</button>`;
  const group = (title, rows) => rows ? `<section class="sheet-group">${title ? `<h3>${esc(title)}</h3>` : ''}<div>${rows}</div></section>` : '';
  const views = names => names.map(name => row(`data-go="${esc(name)}"`, name, activeView === name)).join('');
  const roleRows = roles.map(role => row(`data-go="role:${esc(role.id)}"`, role.name, activeView === `role:${role.id}`)).join('');
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Plus"><div class="sheet-grabber" aria-hidden="true"></div><div class="sheet-scroll">
    ${group('Mes rôles', roleRows)}
    ${group('Organisation', views(['Patrouilles', 'TODO', 'Récurrences', 'Documents', 'Outils']))}
    ${group('Compte', views(['Mon profil', 'Vie privée', 'Paramètres', ...(isWebDeveloper ? ['Web developer'] : [])]))}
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
