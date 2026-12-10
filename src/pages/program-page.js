// Carte d'accueil : un seul « + » pour les responsables d'une réunion dans les 7 jours.
export function programTodoCard({ events, esc }) {
  if (!events.length) return '';
  return `<section class="card program-todo"><div><h2>Programme à poster</h2><p class="subheading">Tu gères ${events.length > 1 ? `${events.length} réunions` : 'une réunion'} dans les 7 prochains jours.</p></div><button type="button" class="button" id="program-add">+ Poster le programme</button></section>`;
}

// Même base que le formulaire de réunion : nom du fichier, lien du fichier, note facultative.
export function programFields({ events, esc, dateLabel, driveReady }) {
  const options = events.map(e => `<option value="${esc(e.id)}">${esc(e.title)} · ${esc(dateLabel(e.starts_at))}${e.starts_time ? ` ${esc(String(e.starts_time).slice(0, 5))}` : ''}</option>`).join('');
  return `<div class="wide"><label for="program-event">Réunion concernée</label><select class="field" id="program-event" name="event_id" required>${options}</select></div>
<div class="wide"><label for="program-file-name">Nom du fichier</label><input class="field" id="program-file-name" name="file_name" placeholder="Programme, ordre du jour…" maxlength="150"></div>
<div class="wide"><label for="program-file-url">Lien du fichier (facultatif)</label><input class="field" id="program-file-url" name="file_url" type="url" placeholder="https://drive.google.com/…">${driveReady ? '<div class="page-actions"><button type="button" class="button secondary small" data-program-drive>Choisir dans le Drive</button></div>' : ''}</div>
<div class="wide"><label for="program-notes">Note (facultatif)</label><textarea class="field" id="program-notes" name="notes" rows="3" maxlength="1000"></textarea></div>
<div class="wide"><label class="inline-check"><input type="checkbox" name="notify" checked> Prévenir le staff par notification</label></div>`;
}
