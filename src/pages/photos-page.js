// Page du rôle « Photos » : albums partagés de la saison (année, chefs uniquement, un par camp et par hike).
// Ne stocke que des liens (table photo_albums, réservée aux chefs) ; les photos restent dans l'outil de partage choisi.
import { esc } from '../lib/escape-html.js';
import { openDialog } from '../components/dialog.js';
import { albumPlan, isHttpsUrl } from '../lib/photo-albums.js';
import { formatDate } from '../lib/materiel.js';
import { PHOTO_PERMANENT_ALBUMS, PHOTO_EVENT_ALBUMS, PHOTO_REMINDER_DAYS, SEASON_FIRST_MONTH } from '../config/staff.config.js';

const ICON_EDIT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const ICON_TRASH = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg>';
const ICON_LOCK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const ICON_PEOPLE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.5a3 3 0 0 1 0 5.6M18 14.4c1.8.8 3 2.6 3 5.6"/></svg>';

const dateRange = (start, end) => (end && end !== start ? `${formatDate(new Date(`${start}T12:00:00Z`))} → ${formatDate(new Date(`${end}T12:00:00Z`))}` : formatDate(new Date(`${start}T12:00:00Z`)));
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

export async function mountPhotos({ root, supabase, season, events, userId, todayISO, onChange = () => {} }) {
  let albums = [], notice = '';

  async function load() {
    const { data, error } = await supabase.from('photo_albums').select('*').order('created_at');
    if (error) { root.innerHTML = `<section class="card"><h3>Photos</h3><p class="subheading">Impossible de charger les albums (accès réservé aux chefs).</p><p class="notice">${esc(error.message)}</p></section>`; return false; }
    albums = data || []; return true;
  }
  const plan = () => albumPlan({ season, albums, events, todayISO, permanent: PHOTO_PERMANENT_ALBUMS, eventKinds: PHOTO_EVENT_ALBUMS, reminderDays: PHOTO_REMINDER_DAYS, firstMonth: SEASON_FIRST_MONTH });

  const iconButton = (act, attrs, label, icon, extra = '') => `<button type="button" class="icon-button ${extra}" data-act="${act}" ${attrs} title="${esc(label)}" aria-label="${esc(label)}">${icon}</button>`;
  const openLink = album => `<a class="button small" href="${esc(album.url)}" target="_blank" rel="noopener noreferrer">Ouvrir l’album</a>`;

  function freshnessBadge({ state, days }) {
    if (state === 'missing') return '<span class="photo-badge is-missing">Album à créer</span>';
    if (state === 'never') return '<span class="photo-badge is-stale">Aucune photo ajoutée</span>';
    if (state === 'stale') return `<span class="photo-badge is-stale">À alimenter · dernier ajout il y a ${plural(days, 'jour')}</span>`;
    return `<span class="photo-badge is-fresh">${days === 0 ? 'À jour · photos ajoutées aujourd’hui' : `À jour · dernier ajout il y a ${plural(days, 'jour')}`}</span>`;
  }

  function permanentCard({ def, album, freshness }) {
    const attrs = `data-kind="${esc(def.kind)}"`;
    return `<article class="photo-card ${def.chefOnly ? 'is-chef' : ''} is-${freshness.state}"><div class="photo-card-head"><span class="photo-audience">${def.chefOnly ? `${ICON_LOCK} Chefs uniquement` : `${ICON_PEOPLE} Partagé avec les familles`}</span>${freshnessBadge(freshness)}</div><h3>${esc(def.label)}</h3><p class="subheading">${esc(def.hint)}</p>${album?.notes ? `<p class="photo-notes">${esc(album.notes)}</p>` : ''}<div class="photo-actions">${album?.url ? `${openLink(album)}<button class="button secondary small" data-act="added" data-id="${esc(album.id)}">J’ai ajouté des photos</button>${iconButton('edit-permanent', attrs, `Modifier le lien de ${def.label}`, ICON_EDIT)}` : `<button class="button small" data-act="edit-permanent" ${attrs}>Ajouter le lien de l’album</button>`}</div></article>`;
  }

  function activityRow(item) {
    const { album, event, state } = item;
    const when = dateRange(item.start, item.end);
    const stateText = state === 'upcoming' ? 'À venir' : state === 'ongoing' ? 'En cours' : 'Passé';
    return `<li class="photo-row ${album?.url ? '' : state === 'upcoming' ? '' : 'needs-album'}"><div class="photo-row-main"><strong>${esc(event.title.trim())}</strong><span>${esc(when)} · ${stateText}</span>${album?.notes ? `<span class="photo-notes">${esc(album.notes)}</span>` : ''}</div><div class="photo-row-actions">${album?.url ? `${openLink(album)}${iconButton('edit-album', `data-id="${esc(album.id)}"`, `Modifier l’album ${event.title}`, ICON_EDIT)}${iconButton('delete-album', `data-id="${esc(album.id)}"`, `Supprimer l’album ${event.title}`, ICON_TRASH, 'danger')}` : `<button class="button ${state === 'upcoming' ? 'secondary' : ''} small" data-act="add-for-event" data-kind="${esc(item.kind)}" data-event="${esc(event.id)}" data-title="${esc(event.title.trim())}" data-start="${esc(item.start)}" data-end="${esc(item.end)}">${state === 'upcoming' ? 'Ajouter le lien' : 'Créer l’album'}</button>`}</div></li>`;
  }

  function otherRow(album) {
    return `<li class="photo-row"><div class="photo-row-main"><strong>${esc(album.title)}</strong><span>${esc(album.kind)}${album.event_start ? ` · ${esc(dateRange(album.event_start, album.event_end))}` : ''}</span></div><div class="photo-row-actions">${album.url ? openLink(album) : ''}${iconButton('edit-album', `data-id="${esc(album.id)}"`, `Modifier ${album.title}`, ICON_EDIT)}${iconButton('delete-album', `data-id="${esc(album.id)}"`, `Supprimer ${album.title}`, ICON_TRASH, 'danger')}</div></li>`;
  }

  function paint() {
    const p = plan();
    const todo = [];
    for (const slot of p.toFill) todo.push(slot.freshness.state === 'missing' ? `lien de « ${slot.def.label} » à ajouter` : `« ${slot.def.label} » à alimenter`);
    if (p.toCreate.length) todo.push(`${plural(p.toCreate.length, 'album')} à créer pour des activités passées`);
    root.innerHTML = `<section class="card photos-root"><div class="photo-top"><div><span class="eyebrow">Albums partagés · ${esc(season)}</span><h2>Photos</h2></div><button class="button small" data-act="add-other">+ Autre album</button></div>${todo.length ? `<p class="photo-alert" role="status">À faire : ${esc(todo.join(' · '))}.</p>` : '<p class="photo-alert is-ok" role="status">Tous les albums de la saison sont à jour.</p>'}${notice ? `<p class="notice" role="alert">${esc(notice)}</p>` : ''}
<div class="photo-permanent">${p.permanent.map(permanentCard).join('')}</div>
${p.groups.map(g => `<section class="photo-group"><h4>${esc(g.plural)}<span class="recipe-count">${g.items.length}</span></h4><ul class="photo-list">${g.items.map(activityRow).join('')}</ul></section>`).join('') || '<p class="empty">Aucun camp ni hike dans le calendrier de cette saison. Ils apparaîtront ici dès qu’ils seront ajoutés au calendrier.</p>'}
${p.others.length ? `<section class="photo-group"><h4>Autres albums<span class="recipe-count">${p.others.length}</span></h4><ul class="photo-list">${p.others.map(otherRow).join('')}</ul></section>` : ''}
<p class="setup">Le lien d’un album de camp ou de hike apparaît automatiquement dans le calendrier des chefs et dans l’agenda des scouts (jamais celui de l’album chefs uniquement). Les photos de mineurs demandent l’accord des familles (droit à l’image). Les liens d’albums ne sont visibles que par les chefs ; partage-les aux familles par le canal habituel, et ne partage jamais l’album chefs uniquement.</p></section>`;
  }

  const refresh = async () => { if (await load()) paint(); onChange(); };
  const check = ({ error }) => { if (error) throw new Error(error.message); };
  const today = () => todayISO;

  function albumForm({ album = null, kind, title = '', start = null, end = null, eventId = null, chefOnly = false, fixedTitle = false }) {
    openDialog({
      title: album ? 'Modifier l’album' : 'Lien de l’album', onDone: refresh,
      fields: `${fixedTitle ? `<input type="hidden" name="title" value="${esc(title)}"><p class="wide"><strong>${esc(title)}</strong></p>` : `<div class="wide"><label>Nom de l’album<input class="field" name="title" value="${esc(album?.title ?? title)}" required maxlength="120"></label></div>`}<div class="wide"><label>Lien de l’album partagé<input class="field" type="url" name="url" value="${esc(album?.url || '')}" placeholder="https://photos.app.goo.gl/…" required maxlength="600" inputmode="url"></label><small class="muted">Google Photos, iCloud, Drive… tout lien https qui ouvre l’album.</small></div><div class="wide"><label>Note (facultatif)<textarea class="field" name="notes" rows="2" maxlength="1000" placeholder="Qui peut ajouter des photos, mot de passe, règles de tri…">${esc(album?.notes || '')}</textarea></label></div>`,
      onSave: async v => {
        const url = String(v.url || '').trim();
        if (!isHttpsUrl(url)) throw new Error('Le lien doit commencer par https://');
        const row = { title: v.title.trim(), url, notes: (v.notes || '').trim() || null, updated_at: new Date().toISOString() };
        if (!row.title) throw new Error('Donne un nom à l’album.');
        if (album) check(await supabase.from('photo_albums').update(row).eq('id', album.id));
        else check(await supabase.from('photo_albums').insert({ ...row, season, kind, event_start: start, event_end: end, event_id: eventId, chef_only: chefOnly, created_by: userId }));
      }
    });
  }

  function otherForm() {
    openDialog({
      title: 'Nouvel album', onDone: refresh,
      fields: `<div class="wide"><label>Nom de l’album<input class="field" name="title" required maxlength="120" placeholder="Ex. Veillée de Noël"></label></div><div class="wide"><label>Lien de l’album partagé<input class="field" type="url" name="url" required maxlength="600" placeholder="https://…" inputmode="url"></label></div><div class="wide"><label>Note (facultatif)<textarea class="field" name="notes" rows="2" maxlength="1000"></textarea></label></div>`,
      onSave: async v => {
        const url = String(v.url || '').trim();
        if (!isHttpsUrl(url)) throw new Error('Le lien doit commencer par https://');
        check(await supabase.from('photo_albums').insert({ season, kind: 'autre', title: v.title.trim(), url, notes: (v.notes || '').trim() || null, created_by: userId }));
      }
    });
  }

  const actions = {
    'edit-permanent': (id, el) => {
      const def = PHOTO_PERMANENT_ALBUMS.find(d => d.kind === el.dataset.kind);
      albumForm({ album: albums.find(a => a.season === season && a.kind === def.kind) || null, kind: def.kind, title: def.label, chefOnly: def.chefOnly, fixedTitle: true });
    },
    'add-for-event': (id, el) => albumForm({ kind: el.dataset.kind, title: el.dataset.title, start: el.dataset.start, end: el.dataset.end, eventId: el.dataset.event }),
    'edit-album': id => { const album = albums.find(a => a.id === id); if (album) albumForm({ album, kind: album.kind }); },
    'add-other': () => otherForm(),
    added: async id => check(await supabase.from('photo_albums').update({ last_added_on: today(), updated_at: new Date().toISOString() }).eq('id', id)),
    'delete-album': async id => {
      const album = albums.find(a => a.id === id);
      if (!album || !confirm(`Retirer l’album « ${album.title} » de la liste ? Les photos elles-mêmes ne sont pas supprimées.`)) return;
      check(await supabase.from('photo_albums').delete().eq('id', id));
    }
  };

  root.addEventListener('click', async event => {
    const button = event.target.closest('[data-act]');
    if (!button) return;
    try {
      notice = '';
      const result = await actions[button.dataset.act]?.(button.dataset.id, button);
      if (result !== false && !document.querySelector('.modal-backdrop')) await refresh();
    } catch (error) { notice = error.message || 'Action impossible.'; paint(); }
  });

  if (await load()) paint();
}
