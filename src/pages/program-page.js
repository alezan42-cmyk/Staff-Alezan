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
  return canEdit ? `<div class="program-block"><button type="button" class="button small" data-program-event="${esc(event.id)}">+ Poster le programme</button></div>` : '';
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
