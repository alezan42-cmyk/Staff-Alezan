import { cleanGames } from '../lib/meeting-program.js';

const safeUrl = url => /^https?:\/\//i.test(url || '') ? url : '';

export function gamesListMarkup(games, esc) {
  return cleanGames(games).map(g => `<li>${safeUrl(g.url) ? `<a href="${esc(g.url)}" target="_blank" rel="noopener">${esc(g.name)}</a>` : esc(g.name)}</li>`).join('');
}

// Bloc affiché sous un événement : programme posté, ou bouton « + » pour les responsables.
export function programBlock({ event, program, canEdit, esc, dateTime }) {
  if (program) {
    const games = gamesListMarkup(program.games, esc);
    return `<div class="program-block"><strong class="program-title">Programme</strong>${program.body ? `<p class="program-body">${esc(program.body)}</p>` : ''}${games ? `<ul class="program-games">${games}</ul>` : ''}<small class="muted">Mis à jour ${esc(dateTime(program.updated_at))}</small>${canEdit ? ` <button type="button" class="button secondary small" data-program-event="${esc(event.id)}">Modifier le programme</button>` : ''}</div>`;
  }
  return canEdit && !event.file_url ? `<div class="program-block"><button type="button" class="button small" data-program-event="${esc(event.id)}">+ Poster le programme</button></div>` : '';
}

// Carte d'accueil : réunions dont je suis responsable et dont le programme reste à poster.
export function programTodoCard({ events, esc, dateLabel }) {
  if (!events.length) return '';
  const rows = events.slice(0, 3).map(e => `<div class="program-todo-row"><div><strong>${esc(e.title)}</strong><span>${esc(dateLabel(e.starts_at))}${e.starts_time ? ` · ${esc(String(e.starts_time).slice(0, 5))}` : ''}</span></div><button type="button" class="button small" data-program-event="${esc(e.id)}">+ Poster le programme</button></div>`).join('');
  return `<section class="card program-todo"><div class="card-title"><h2>Programme à poster</h2><span class="tag">${events.length}</span></div><p class="subheading">Tu es responsable de ${events.length > 1 ? 'ces réunions' : 'cette réunion'}.</p>${rows}</section>`;
}

export function programFields({ program, esc, driveReady }) {
  const games = cleanGames(program?.games);
  return `<div class="wide"><label for="program-body">Programme de la réunion</label><textarea class="field" id="program-body" name="body" rows="7" maxlength="5000" placeholder="Accueil, jeu, activité, rangement… (horaires, matériel à prévoir)">${esc(program?.body || '')}</textarea></div>
<div class="wide program-games-editor"><label>Jeux</label><input type="hidden" name="games" value="${esc(JSON.stringify(games))}"><ul class="program-games" data-games-list></ul>
<div class="page-actions">${driveReady ? '<button type="button" class="button secondary small" data-games-drive>+ Choisir dans le Drive</button>' : ''}</div>
<div class="program-game-add"><input class="field" data-game-name placeholder="Ajouter un jeu à la main (nom)" maxlength="120"><button type="button" class="button secondary small" data-game-add>Ajouter</button></div>
${driveReady ? '' : '<small class="muted">Le Drive n’est pas configuré : saisis le nom des jeux à la main.</small>'}</div>
<div class="wide"><label class="inline-check"><input type="checkbox" name="notify" checked> Prévenir le staff par notification</label></div>`;
}
