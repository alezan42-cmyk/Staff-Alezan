import { esc } from '../lib/escape-html.js';

export function profileChipMarkup(profile, member) {
  const name = profile?.display_name || member?.name || 'Mon profil';
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'P';
  return `<button class="profile-chip" id="open-profile" data-view="Mon profil" aria-label="Ouvrir le profil de ${esc(name)}"><span class="profile-avatar">${esc(initials)}</span><span class="profile-chip-copy"><strong>${esc(name)}</strong><small>${esc(member?.totem || 'Profil du staff')}</small></span><span class="profile-chevron">⌄</span></button>`;
}
