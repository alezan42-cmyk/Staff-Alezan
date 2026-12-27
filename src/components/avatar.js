import { esc } from '../lib/escape-html.js';
import { avatarUrl, initialsOf } from '../lib/avatars.js';

// Photo de la personne, sinon ses initiales. Décoratif : le nom est toujours écrit à côté.
export function avatarMarkup({ id, name }, className = 'person-avatar') {
  const url = avatarUrl(id);
  return `<span class="${className}${url ? ' has-photo' : ''}" aria-hidden="true">${url ? `<img src="${esc(url)}" alt="" decoding="async">` : esc(initialsOf(name))}</span>`;
}
