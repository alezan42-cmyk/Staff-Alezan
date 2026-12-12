// Carnet des membres de staff d'autres sections (nom, totem, téléphone, note). Visible des chefs uniquement.
export function externalContactsPage({ contacts, esc }) {
  const rows = contacts.map(c => `<tr>
    <td>${esc([c.first_name, c.last_name].filter(Boolean).join(' '))}</td><td>${esc(c.totem || '')}</td>
    <td>${c.phone ? `<a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>` : '—'}</td><td>${esc(c.note || '')}</td>
    <td class="actions"><button class="button secondary small" data-edit-external="${esc(c.id)}">Modifier</button> <button class="button secondary small" data-delete-external="${esc(c.id)}" aria-label="Supprimer ${esc(c.first_name)} ${esc(c.last_name)}">Supprimer</button></td></tr>`).join('');
  return `<section class="card" id="external-contacts"><div class="list-head"><div><h2>Contacts d’autres sections</h2><p class="subheading" style="margin-top:6px">Staff des autres sections : nom, totem, téléphone et une note (ex. « chef Pio 1 »). Visible uniquement par les chefs.</p></div><button class="button small" id="add-external-contact">+ Ajouter un contact</button></div>
    <div class="table-wrap"><table><thead><tr><th>Nom</th><th>Totem</th><th>Téléphone</th><th>Note</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="5">Aucun contact pour l’instant.</td></tr>'}</tbody></table></div></section>`;
}
