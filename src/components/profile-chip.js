import { esc } from '../lib/escape-html.js';

export function profileChipMarkup(profile, member) {
  const name = profile?.display_name || member?.name || 'Mon profil';
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'P';
  return `<details class="user-menu"><summary class="profile-chip" id="open-profile" aria-label="Menu de ${esc(name)}"><span class="profile-avatar">${esc(initials)}</span><span class="profile-chip-copy"><strong>${esc(name)}</strong><small>${esc(member?.totem || 'Profil du staff')}</small></span><span class="profile-chevron" aria-hidden="true">⌄</span></summary><div class="user-menu-panel"><button type="button" data-view="Mon profil">Mon profil</button><button type="button" class="logout" id="logout">Déconnexion</button></div></details>`;
}

// Ferme les menus déroulants (profil, navigation, autres actions) au clic en dehors ou avec Échap.
const MENUS = 'details.user-menu[open], details.nav-dropdown[open], details.patrol-tools-menu[open]';
export function bindUserMenu() {
  document.addEventListener('click', event => document.querySelectorAll(MENUS).forEach(menu => { if (!menu.contains(event.target)) menu.open = false; }));
  document.addEventListener('keydown', event => { if (event.key === 'Escape') document.querySelectorAll(MENUS).forEach(menu => { menu.open = false; menu.querySelector('summary')?.focus(); }); });
}
