import { avatarMarkup } from '../components/avatar.js';
import { icon } from '../components/icons.js';

const contact = (href, name, label, esc) => `<a class="contact-button" href="${href}" aria-label="${esc(label)}" title="${esc(label)}">${icon(name, 20)}</a>`;

export function teamRosterPage({ people, rows, esc }) {
  const cards = people.map(p => `<li class="person-card">${avatarMarkup(p, 'person-avatar is-large')}<h3>${esc(p.name)}</h3>${p.fullName && p.fullName !== p.name ? `<p>${esc(p.fullName)}</p>` : ''}
<div class="person-roles">${p.roles.length ? p.roles.map(role => `<span>${esc(role)}</span>`).join('') : '<span class="is-empty">Sans rôle</span>'}${p.patrols.map(name => `<span class="is-patrol">${esc(name)}</span>`).join('')}</div>
${p.phone || p.email ? `<div class="person-contacts">${p.phone ? contact(`tel:${esc(p.phone)}`, 'phone', `Appeler ${p.name}`, esc) : ''}${p.email ? contact(`mailto:${esc(p.email)}`, 'mail', `Écrire à ${p.name}`, esc) : ''}</div>` : ''}</li>`).join('');
  return `<ul class="person-grid" aria-label="Équipe du staff">${cards || '<li class="empty">Aucun chef inscrit pour cette saison.</li>'}</ul>
<section class="card" data-fold-default="closed"><h2>Coordonnées et suivi en tableau</h2><div class="table-wrap"><table><thead><tr><th>Prénom</th><th>Totem</th><th>E-mail</th><th>Téléphone</th><th>Patrouille(s)</th><th>Rôles</th><th>Urgentes</th><th>À faire</th><th>En cours</th><th>Terminées</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table></div><p class="subheading" style="margin-top:12px">Pour répartir le travail, pas pour comparer : une tâche partagée apparaît chez chaque responsable. L’avancement commun est sur l’accueil.</p></section>`;
}
