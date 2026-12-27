import { esc } from '../lib/escape-html.js';
import { avatarMarkup } from '../components/avatar.js';

export function profilePage({ person, hasPhoto, subtitle, formMarkup }) {
  return `<section class="card profile-card"><div class="profile-photo">${avatarMarkup(person, 'person-avatar is-xl')}<h2>${esc(person.name)}</h2>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}
<div class="page-actions"><label class="button secondary" for="avatar-file">${hasPhoto ? 'Changer la photo' : 'Ajouter une photo'}</label><input type="file" id="avatar-file" class="sr-file" accept="image/jpeg,image/png,image/webp">${hasPhoto ? '<button type="button" class="button secondary" id="avatar-remove">Retirer</button>' : ''}</div>
<p class="muted">Facultatif. Visible seulement par les chefs du staff.</p><div class="notice" id="avatar-notice" aria-live="polite"></div></div>${formMarkup}</section>`;
}
