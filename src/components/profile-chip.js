import { esc } from '../lib/escape-html.js';

export function profileChipMarkup(profile, member) {
  const name = profile?.display_name || member?.name || 'Mon profil';
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'P';
  return `<details class="user-menu"><summary class="profile-chip" id="open-profile" aria-label="Menu de ${esc(name)}"><span class="profile-avatar">${esc(initials)}</span><span class="profile-chip-copy"><strong>${esc(name)}</strong><small>${esc(member?.totem || 'Profil du staff')}</small></span><span class="profile-chevron">⌄</span></summary><div class="user-menu-panel"><button type="button" data-view="Mon profil">Mon profil</button><button type="button" class="logout" id="logout">Déconnexion</button></div></details>`;
}

// Ferme le menu au clic en dehors ou avec Échap.
export function bindUserMenu() {
  const menu = () => document.querySelector('.user-menu');
  document.addEventListener('click', event => { const m = menu(); if (m?.open && !m.contains(event.target)) m.open = false; });
  document.addEventListener('keydown', event => { const m = menu(); if (event.key === 'Escape' && m?.open) { m.open = false; m.querySelector('summary')?.focus(); } });
}
