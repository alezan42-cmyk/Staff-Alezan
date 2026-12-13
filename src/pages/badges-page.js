// Page du rôle « Badges » : suivi des avancées par scout (1 badge personnel + le badge de la patrouille),
// votes de patrouille, création du formulaire de choix et import des réponses.
// Le catalogue des badges est dans src/config/badges.catalog.js ; les avancées sont enregistrées dans badge_actions.
import { esc } from '../lib/escape-html.js';
import { parseCsvMatrix } from '../lib/csv.js';
import { loadXlsxLibrary } from '../lib/xlsx-loader.js';
import { downloadText } from '../lib/files.js';
import { BADGES, BADGE_REGIONS } from '../config/badges.catalog.js';
import { BADGE_TARGET_DEGREES, BADGE_FORM_TITLE, BADGE_CLEANUP_REMINDER_MONTH } from '../config/staff.config.js';
import { badgeLabel, regionOf, badgeProgress, scoutStatus, patrolVotes, parseResponses, matchResponses, buildFormScript, norm, cleanupDue, buildArchiveCsv } from '../lib/badges.js';

const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
const scoutLabel = s => s.totem ? `${s.totem}${s.first_name ? ` (${s.first_name})` : ''}` : (s.name || `${s.first_name || ''} ${s.last_name || ''}`.trim());
const ICON_TRASH = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg>';

export async function mountBadges({ root, supabase, season, scouts, patrols, userId, todayISO, staffName = '' }) {
  let choices = new Map(), patrolChoices = new Map(), actions = [];
  let tab = 'track', filter = { q: '', patrol: '', status: '' }, importState = null, notice = '';
  const patrolById = new Map(patrols.map(p => [p.id, p]));
  const patrolName = scout => patrolById.get(scout.patrol_id)?.name || scout.patrols?.name || '';
  const byScout = new Map(scouts.map(s => [s.id, s]));

  async function load() {
    const ids = scouts.map(s => s.id);
    const [c, p, a] = await Promise.all([
      supabase.from('badge_choices').select('*').eq('season', season),
      supabase.from('badge_patrol_choices').select('*').eq('season', season),
      supabase.from('badge_actions').select('*').eq('season', season)
    ]);
    const error = c.error || p.error || a.error;
    if (error) { root.innerHTML = `<section class="card"><h3>Badges</h3><p class="subheading">Impossible de charger les badges (accès réservé aux chefs).</p><p class="notice">${esc(error.message)}</p></section>`; return false; }
    choices = new Map((c.data || []).filter(r => ids.includes(r.scout_id)).map(r => [r.scout_id, r]));
    patrolChoices = new Map((p.data || []).map(r => [r.patrol_id, r.badge]));
    actions = (a.data || []).filter(r => ids.includes(r.scout_id));
    return true;
  }

  const rowsFor = (scoutId, badge) => actions.filter(r => r.scout_id === scoutId && r.badge === badge);
  function statusOf(scout) {
    const actionsByBadge = {};
    for (const r of actions.filter(x => x.scout_id === scout.id)) (actionsByBadge[r.badge] ||= []).push(r);
    return scoutStatus({ personal: choices.get(scout.id)?.personal_badge || null, patrolBadge: patrolChoices.get(scout.patrol_id) || null, actionsByBadge, target: BADGE_TARGET_DEGREES });
  }

  // ── Suivi ──────────────────────────────────────────────────────────────────
  const bar = p => `<span class="bdg-bar ${p.complete ? 'is-complete' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="${p.target}" aria-valuenow="${p.degrees}"><span style="width:${p.percent}%"></span></span>`;
  function miniBadge(label, part) {
    if (!part) return `<div class="bdg-mini is-none"><span class="bdg-mini-label">${esc(label)}</span><span class="bdg-mini-name">Pas choisi</span></div>`;
    return `<div class="bdg-mini"><span class="bdg-mini-label">${esc(label)}</span><span class="bdg-mini-name">${esc(badgeLabel(part.badge))}</span>${bar(part)}<span class="bdg-mini-deg">${part.degrees}° / ${part.target}°</span></div>`;
  }
  function visibleScouts() {
    const q = norm(filter.q);
    return scouts.filter(s => {
      if (filter.patrol && s.patrol_id !== filter.patrol) return false;
      if (q && !norm(`${s.totem} ${s.first_name} ${s.last_name} ${s.name}`).includes(q)) return false;
      const st = statusOf(s);
      if (filter.status === 'done') return st.goalReached;
      if (filter.status === 'todo') return !st.goalReached;
      if (filter.status === 'nobadge') return st.missing.length > 0;
      return true;
    }).sort((a, b) => patrolName(a).localeCompare(patrolName(b), 'fr-BE') || scoutLabel(a).localeCompare(scoutLabel(b), 'fr-BE'));
  }
  function trackTab() {
    const list = visibleScouts();
    const options = (items, selected) => items.map(([v, l]) => `<option value="${esc(v)}" ${v === selected ? 'selected' : ''}>${esc(l)}</option>`).join('');
    return `<div class="bdg-toolbar"><input class="field" type="search" id="bdg-q" placeholder="Rechercher un scout…" value="${esc(filter.q)}" aria-label="Rechercher un scout" autocomplete="off"><select id="bdg-patrol" aria-label="Patrouille">${options([['', 'Toutes les patrouilles'], ...patrols.map(p => [p.id, p.name])], filter.patrol)}</select><select id="bdg-status" aria-label="État">${options([['', 'Tous'], ['todo', 'Objectif non atteint'], ['done', 'Objectif atteint'], ['nobadge', 'Badge à choisir']], filter.status)}</select></div>
<ul class="bdg-list">${list.map(s => { const st = statusOf(s); return `<li><button type="button" class="bdg-row ${st.goalReached ? 'is-goal' : ''}" data-open-scout="${esc(s.id)}"><span class="bdg-who"><strong>${esc(scoutLabel(s))}</strong><span>${esc(patrolName(s) || 'Sans patrouille')}${s.year_group ? ` · ${esc(s.year_group)}` : ''}</span></span>${miniBadge('Personnel', st.personal)}${miniBadge('Patrouille', st.patrol)}<span class="bdg-goal" title="${st.goalReached ? 'Objectif atteint' : st.sameBadge ? 'Le badge personnel doit être différent de celui de la patrouille' : 'Objectif : 1 badge personnel + 1 badge de patrouille'}">${st.goalReached ? '✓' : st.sameBadge ? '!' : ''}</span></button></li>`; }).join('') || '<li class="empty">Aucun scout ne correspond.</li>'}</ul>`;
  }

  // ── Patrouilles ────────────────────────────────────────────────────────────
  function patrolsTab() {
    const votes = patrolVotes(scouts, choices, patrols.filter(p => scouts.some(s => s.patrol_id === p.id)));
    return `<p class="subheading bdg-intro">Chaque scout vote pour un badge de patrouille. Le badge le plus voté est proposé ; en cas d’égalité, choisis-le ici.</p><div class="bdg-patrols">${votes.map(v => {
      const chosen = patrolChoices.get(v.patrol.id) || '';
      const members = v.members.map(statusOf);
      const done = members.filter(m => m.patrol?.complete).length;
      const suggestion = v.top.length === 1 ? `Proposé : ${badgeLabel(v.top[0])}` : v.top.length > 1 ? `Égalité : ${v.top.map(badgeLabel).join(' / ')}` : 'Aucun vote';
      return `<article class="bdg-patrol"><div class="bdg-patrol-head"><h3>${esc(v.patrol.name)}</h3><span class="photo-badge ${chosen ? 'is-fresh' : 'is-stale'}">${chosen ? esc(badgeLabel(chosen)) : 'Badge à choisir'}</span></div><p class="subheading">${plural(v.members.length, 'scout')} · ${plural(v.voters, 'vote')} · ${esc(suggestion)}</p>${v.votes.length ? `<ul class="bdg-votes">${v.votes.map(x => `<li title="${esc(x.scoutIds.map(id => scoutLabel(byScout.get(id))).join(', '))}"><span>${esc(badgeLabel(x.badge))}</span><strong>${x.count}</strong></li>`).join('')}</ul>` : ''}<div class="bdg-patrol-actions"><select data-patrol-badge="${esc(v.patrol.id)}" aria-label="Badge retenu pour ${esc(v.patrol.name)}"><option value="">— Badge retenu —</option>${BADGE_REGIONS.map(r => `<optgroup label="${esc(r.label)}">${r.badges.map(id => `<option value="${id}" ${id === chosen ? 'selected' : ''}>${esc(BADGES[id].label)}</option>`).join('')}</optgroup>`).join('')}</select>${!chosen && v.top.length === 1 ? `<button class="button small" data-adopt="${esc(v.patrol.id)}" data-badge="${esc(v.top[0])}">Adopter « ${esc(badgeLabel(v.top[0]))} »</button>` : ''}</div>${chosen ? `<p class="subheading">${done} / ${v.members.length} ont validé ce badge</p>` : ''}</article>`;
    }).join('') || '<p class="empty">Aucune patrouille avec des scouts cette saison.</p>'}</div>`;
  }

  // ── Fin d'année : archive puis suppression des données de la saison ──────────
  function cleanupTab() {
    const counts = { choices: choices.size, patrols: patrolChoices.size, actions: actions.length };
    const empty = !counts.choices && !counts.patrols && !counts.actions;
    return `<section class="bdg-step"><h3>Nettoyer les données de ${esc(season)}</h3><p class="subheading">Les choix de badges et les avancées concernent des mineurs : à la fin de l’année, on ne les garde pas. Télécharge d’abord l’archive si tu veux conserver un bilan, puis supprime.</p><p class="bdg-summary">${plural(counts.choices, 'choix de scout')} · ${plural(counts.patrols, 'badge')} de patrouille · ${plural(counts.actions, 'action cochée')}</p><div class="page-actions"><button class="button secondary small" data-act="download-archive" ${empty ? 'disabled' : ''}>Télécharger l’archive (CSV)</button><button class="button danger small" data-act="cleanup" ${empty ? 'disabled' : ''}>Supprimer les données de la saison…</button></div>${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ''}<p class="subheading">Le catalogue des badges n’est pas touché. Le fichier CSV contient des noms : garde-le dans un endroit privé du staff.</p></section>`;
  }
  async function cleanup() {
    const typed = window.prompt(`Cette action supprime définitivement les choix, votes et avancées de badges de la saison ${season}.\n\nTape « ${season} » pour confirmer.`);
    if (typed === null) return;
    if (typed.trim() !== season) throw new Error('Confirmation incorrecte : rien n’a été supprimé.');
    check(await supabase.from('badge_actions').delete().eq('season', season));
    check(await supabase.from('badge_choices').delete().eq('season', season));
    check(await supabase.from('badge_patrol_choices').delete().eq('season', season));
    choices = new Map(); patrolChoices = new Map(); actions = [];
    notice = `Données de badges de la saison ${season} supprimées.`;
  }

  // ── Formulaire et import ───────────────────────────────────────────────────
  const formScript = () => buildFormScript({ title: BADGE_FORM_TITLE(season, staffName), patrols: patrols.filter(p => scouts.some(s => s.patrol_id === p.id)).map(p => p.name) });
  function formTab() {
    const importHtml = importState ? importPreview() : '<p class="subheading">Aucun fichier analysé.</p>';
    return `<section class="bdg-step"><h3>1. Créer le formulaire</h3><p class="subheading">Le script crée dans ton compte Google le formulaire (nom ou totem, patrouille, badge personnel, vote de badge de patrouille) et le tableur des réponses. Les patrouilles et les 15 badges viennent du site.</p><ol class="bdg-howto"><li>Ouvre <strong>script.google.com</strong> › <em>Nouveau projet</em>.</li><li>Colle le script, puis lance « creerFormulaireBadges » et autorise l’accès.</li><li>Les liens (formulaire à envoyer aux scouts, tableur des réponses) s’affichent dans le journal d’exécution.</li></ol><div class="page-actions"><button class="button small" data-act="copy-script">Copier le script</button><button class="button secondary small" data-act="download-script">Télécharger le script (.gs)</button></div></section>
<section class="bdg-step"><h3>2. Importer les réponses</h3><p class="subheading">Télécharge le tableur des réponses (Fichier › Télécharger › .xlsx ou .csv) et dépose-le ici. Si un scout a répondu plusieurs fois, la dernière réponse est gardée. Supprime ensuite le tableur de Google : il contient des noms de mineurs.</p><div class="page-actions"><button class="button small" data-act="pick-file">Choisir le fichier…</button><input type="file" id="bdg-file" accept=".xlsx,.xls,.csv,text/csv" hidden></div>${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ''}${importHtml}</section>`;
  }
  function importPreview() {
    const { matches, summary } = importState;
    const rank = { unmatched: 0, ambiguous: 1, probable: 2, ok: 3 };
    const options = chosen => `<option value="">— Ignorer —</option>${[...scouts].sort((a, b) => scoutLabel(a).localeCompare(scoutLabel(b), 'fr-BE')).map(s => `<option value="${esc(s.id)}" ${s.id === chosen ? 'selected' : ''}>${esc(scoutLabel(s))} · ${esc(patrolName(s))}</option>`).join('')}`;
    const row = (m, i) => `<tr class="is-${m.status}"><td><strong>${esc(m.response.name)}</strong><br><span class="muted">${esc(m.response.patrol)}</span></td><td><select data-match="${i}" aria-label="Scout pour ${esc(m.response.name)}">${options(m.scoutId)}</select></td><td>${m.response.personal ? esc(badgeLabel(m.response.personal)) : '—'}</td><td>${m.response.vote ? esc(badgeLabel(m.response.vote)) : '—'}${m.response.issues.length ? `<br><span class="notice">${esc(m.response.issues.join(', '))}</span>` : ''}</td></tr>`;
    const indexed = matches.map((m, i) => [m, i]);
    const review = indexed.filter(([m]) => m.status !== 'ok' || m.response.issues.length).sort((a, b) => rank[a[0].status] - rank[b[0].status]);
    const fine = indexed.filter(([m]) => m.status === 'ok' && !m.response.issues.length);
    const table = list => `<div class="bdg-table-wrap"><table class="bdg-table"><thead><tr><th>Réponse</th><th>Scout</th><th>Personnel</th><th>Patrouille</th></tr></thead><tbody>${list.map(([m, i]) => row(m, i)).join('')}</tbody></table></div>`;
    const ready = matches.filter(m => m.scoutId).length;
    return `<div class="bdg-import"><p class="bdg-summary">${plural(summary.count, 'réponse')} analysée${summary.count > 1 ? 's' : ''}${summary.duplicates ? ` · ${plural(summary.duplicates, 'doublon')} fusionné${summary.duplicates > 1 ? 's' : ''} (dernière réponse gardée)` : ''} · <strong>${ready}</strong> rapprochée${ready > 1 ? 's' : ''} d’un scout</p>${review.length ? `<h4>À vérifier (${review.length})</h4>${table(review)}` : ''}${fine.length ? `<details><summary>Rapprochements sûrs (${fine.length})</summary>${table(fine)}</details>` : ''}<div class="page-actions"><button class="button" data-act="apply-import" ${ready ? '' : 'disabled'}>Importer ${plural(ready, 'réponse')}</button><button class="button secondary" data-act="cancel-import">Annuler</button></div></div>`;
  }

  async function readFile(file) {
    if (/\.csv$/i.test(file.name)) return parseCsvMatrix(await file.text());
    const XLSX = await loadXlsxLibrary();
    const book = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
    return XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1, raw: true, defval: null });
  }

  async function applyImport() {
    const rows = [], seen = new Set();
    for (const m of importState.matches) {
      if (!m.scoutId || seen.has(m.scoutId)) continue;
      seen.add(m.scoutId);
      const old = choices.get(m.scoutId);
      rows.push({ scout_id: m.scoutId, season, personal_badge: m.response.personal ?? old?.personal_badge ?? null, patrol_vote: m.response.vote ?? old?.patrol_vote ?? null, updated_at: new Date().toISOString() });
    }
    if (!rows.length) throw new Error('Aucune réponse à importer.');
    check(await supabase.from('badge_choices').upsert(rows, { onConflict: 'scout_id,season' }));
    choices = new Map([...choices, ...rows.map(r => [r.scout_id, r])]);
    // Badge de patrouille : adopté seulement s'il n'est pas encore choisi et qu'une majorité nette ressort des votes.
    const adopted = [];
    for (const v of patrolVotes(scouts, choices, patrols)) if (!patrolChoices.get(v.patrol.id) && v.top.length === 1) adopted.push({ patrol_id: v.patrol.id, season, badge: v.top[0], updated_at: new Date().toISOString() });
    if (adopted.length) check(await supabase.from('badge_patrol_choices').upsert(adopted, { onConflict: 'patrol_id,season' }));
    for (const a of adopted) patrolChoices.set(a.patrol_id, a.badge);
    notice = `Import terminé : ${plural(rows.length, 'scout')} mis à jour${adopted.length ? `, ${plural(adopted.length, 'badge')} de patrouille adopté${adopted.length > 1 ? 's' : ''} (majorité nette)` : ''}.`;
    importState = null;
  }

  // ── Fiche d'un scout : cocher les actions ─────────────────────────────────
  function openScout(scoutId) {
    const scout = byScout.get(scoutId);
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    document.body.append(backdrop);
    let message = '';
    const close = () => { document.removeEventListener('keydown', onKey); backdrop.remove(); paint(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);

    function badgeSection(kind, badgeId) {
      const title = kind === 'personal' ? 'Badge personnel' : 'Badge de patrouille';
      if (!badgeId) {
        return `<section class="bdg-sheet-badge"><h3>${title}</h3>${kind === 'personal' ? `<select data-set-personal aria-label="Choisir le badge personnel"><option value="">— Choisir un badge —</option>${BADGE_REGIONS.map(r => `<optgroup label="${esc(r.label)}">${r.badges.map(id => `<option value="${id}">${esc(BADGES[id].label)}</option>`).join('')}</optgroup>`).join('')}</select>` : '<p class="subheading">Pas encore choisi pour la patrouille (onglet Patrouilles).</p>'}</section>`;
      }
      const badge = BADGES[badgeId], rows = rowsFor(scoutId, badgeId), progress = badgeProgress(badgeId, rows, BADGE_TARGET_DEGREES);
      const catalogKeys = new Set(badge.actions.map(a => a.id));
      const customs = rows.filter(r => !catalogKeys.has(r.action_key));
      return `<section class="bdg-sheet-badge" data-badge="${badgeId}"><div class="bdg-sheet-head"><div><span class="eyebrow">${title} · ${esc(regionOf(badgeId)?.label || '')}</span><h3>${esc(badge.label)}</h3></div>${kind === 'personal' ? `<select data-set-personal aria-label="Changer le badge personnel"><option value="">Changer…</option>${BADGE_REGIONS.map(r => `<optgroup label="${esc(r.label)}">${r.badges.map(id => `<option value="${id}">${esc(BADGES[id].label)}</option>`).join('')}</optgroup>`).join('')}</select>` : ''}</div>
<div class="bdg-total ${progress.complete ? 'is-complete' : ''}">${bar(progress)}<strong>${progress.degrees}° / ${progress.target}°</strong>${progress.complete ? '<span class="photo-badge is-fresh">Badge validé</span>' : `<span class="muted">encore ${progress.remaining}°</span>`}</div>
<ul class="bdg-actions">${badge.actions.map(a => {
        const row = rows.find(r => r.action_key === a.id);
        const checked = a.required || Boolean(row);
        const deg = a.degrees == null ? `<input class="field bdg-deg" type="number" min="1" max="360" inputmode="numeric" placeholder="°" data-free-degrees="${a.id}" value="${row ? row.degrees : ''}" ${row ? 'disabled' : ''} aria-label="Degrés">` : `<span class="mat-qty">${a.degrees}°</span>`;
        return `<li class="bdg-action ${checked ? 'is-done' : ''}"><label><input type="checkbox" data-action="${a.id}" data-badge="${badgeId}" ${checked ? 'checked' : ''} ${a.required ? 'disabled' : ''}><span>${esc(a.label)}${a.required ? ' <em class="muted">(d’office)</em>' : ''}</span></label>${deg}</li>`;
      }).join('')}${customs.map(r => `<li class="bdg-action is-done"><label><input type="checkbox" checked disabled><span>${esc(r.label || 'Autre action')}</span></label><span class="mat-qty">${r.degrees}°</span><button type="button" class="icon-button danger" data-del-custom="${esc(r.action_key)}" data-badge="${badgeId}" title="Retirer" aria-label="Retirer cette action">${ICON_TRASH}</button></li>`).join('')}</ul>
<form class="bdg-custom" data-custom="${badgeId}"><input class="field" name="label" placeholder="Autre action (inventée avec le sage)" maxlength="300" required><input class="field bdg-deg" name="degrees" type="number" min="1" max="360" placeholder="°" required aria-label="Degrés"><button class="button secondary small">Ajouter</button></form></section>`;
    }

    function sheet() {
      const personal = choices.get(scoutId)?.personal_badge || null, patrolBadge = patrolChoices.get(scout.patrol_id) || null, st = statusOf(scout);
      backdrop.innerHTML = `<div class="modal bdg-sheet" role="dialog" aria-modal="true" aria-label="Badges de ${esc(scoutLabel(scout))}"><div class="bdg-sheet-top"><div><span class="eyebrow">${esc(patrolName(scout) || 'Sans patrouille')}</span><h2>${esc(scoutLabel(scout))}</h2></div><button type="button" class="button secondary small" data-close>Fermer</button></div>${st.goalReached ? '<p class="photo-alert is-ok">Objectif atteint : badge personnel et badge de patrouille validés.</p>' : st.sameBadge ? '<p class="photo-alert">Le badge personnel doit être différent du badge de patrouille.</p>' : ''}${message ? `<p class="notice" role="alert">${esc(message)}</p>` : ''}${badgeSection('personal', personal)}${badgeSection('patrol', patrolBadge)}</div>`;
    }
    sheet();

    const save = async fn => { try { message = ''; await fn(); } catch (error) { message = error.message || 'Enregistrement impossible.'; } sheet(); };
    backdrop.addEventListener('click', e => { if (e.target === backdrop || e.target.closest('[data-close]')) close(); });
    backdrop.addEventListener('change', e => {
      const input = e.target;
      if (input.matches('[data-set-personal]') && input.value) return save(async () => {
        const row = { scout_id: scoutId, season, personal_badge: input.value, updated_at: new Date().toISOString() };
        check(await supabase.from('badge_choices').upsert(row, { onConflict: 'scout_id,season' }));
        choices.set(scoutId, { ...(choices.get(scoutId) || { patrol_vote: null }), ...row });
      });
      if (input.matches('[data-action]')) return save(async () => {
        const badge = input.dataset.badge, id = input.dataset.action, def = BADGES[badge].actions.find(a => a.id === id);
        if (input.checked) {
          const free = backdrop.querySelector(`[data-free-degrees="${id}"]`);
          const degrees = def.degrees ?? Math.trunc(Number(free?.value));
          if (!(degrees >= 1 && degrees <= 360)) throw new Error('Indique d’abord les degrés de cette action (1 à 360).');
          const row = { scout_id: scoutId, season, badge, action_key: id, label: null, degrees, done_on: todayISO };
          check(await supabase.from('badge_actions').upsert(row, { onConflict: 'scout_id,season,badge,action_key' }));
          actions.push(row);
        } else {
          check(await supabase.from('badge_actions').delete().eq('scout_id', scoutId).eq('season', season).eq('badge', badge).eq('action_key', id));
          actions = actions.filter(r => !(r.scout_id === scoutId && r.badge === badge && r.action_key === id));
        }
      });
    });
    backdrop.addEventListener('click', e => {
      const del = e.target.closest('[data-del-custom]');
      if (!del) return;
      save(async () => {
        const badge = del.dataset.badge, key = del.dataset.delCustom;
        check(await supabase.from('badge_actions').delete().eq('scout_id', scoutId).eq('season', season).eq('badge', badge).eq('action_key', key));
        actions = actions.filter(r => !(r.scout_id === scoutId && r.badge === badge && r.action_key === key));
      });
    });
    backdrop.addEventListener('submit', e => {
      const form = e.target.closest('[data-custom]');
      if (!form) return;
      e.preventDefault();
      save(async () => {
        const data = Object.fromEntries(new FormData(form)), degrees = Math.trunc(Number(data.degrees)), label = String(data.label || '').trim();
        if (!label || !(degrees >= 1 && degrees <= 360)) throw new Error('Décris l’action et indique ses degrés (1 à 360).');
        const row = { scout_id: scoutId, season, badge: form.dataset.custom, action_key: `custom:${crypto.randomUUID()}`, label, degrees, done_on: todayISO };
        check(await supabase.from('badge_actions').insert(row));
        actions.push(row);
      });
    });
  }

  // ── Page ───────────────────────────────────────────────────────────────────
  const check = ({ error }) => { if (error) throw new Error(error.message); };
  function paint() {
    const statuses = scouts.map(statusOf);
    const reached = statuses.filter(s => s.goalReached).length, none = statuses.filter(s => s.missing.length).length;
    const tabs = [['track', 'Suivi'], ['patrols', 'Patrouilles'], ['form', 'Formulaire et réponses'], ['cleanup', 'Fin d’année']];
    root.innerHTML = `<section class="card bdg-root"><div class="photo-top"><div><span class="eyebrow">Badges · ${esc(season)}</span><h2>Avancées des scouts</h2></div></div>${cleanupDue(season, todayISO, BADGE_CLEANUP_REMINDER_MONTH) && (choices.size || actions.length) ? `<p class="photo-alert" role="status">La saison ${esc(season)} se termine : pense à nettoyer les données (onglet « Fin d’année »).</p>` : ''}<div class="bdg-summary-cards"><div><strong>${reached} / ${scouts.length}</strong><span>objectif atteint (1 personnel + 1 patrouille)</span></div><div><strong>${none}</strong><span>${none > 1 ? 'scouts avec un badge' : 'scout avec un badge'} à choisir</span></div></div><div class="segmented bdg-tabs" role="tablist" aria-label="Badges">${tabs.map(([id, label]) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${tab === id}">${label}</button>`).join('')}</div>${tab === 'form' || tab === 'cleanup' ? '' : notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ''}<div class="bdg-panel">${tab === 'patrols' ? patrolsTab() : tab === 'form' ? formTab() : tab === 'cleanup' ? cleanupTab() : trackTab()}</div></section>`;
    const q = root.querySelector('#bdg-q');
    if (q) { q.oninput = () => { filter.q = q.value; repaintList(); }; }
  }
  function repaintList() {
    const list = root.querySelector('.bdg-list');
    if (list) list.outerHTML = trackTab().match(/<ul class="bdg-list">[\s\S]*<\/ul>/)[0];
  }

  root.addEventListener('click', async e => {
    const tabButton = e.target.closest('[data-tab]');
    if (tabButton) { tab = tabButton.dataset.tab; notice = tab === 'form' || tab === 'cleanup' ? notice : ''; paint(); return; }
    const open = e.target.closest('[data-open-scout]');
    if (open) { openScout(open.dataset.openScout); return; }
    const adopt = e.target.closest('[data-adopt]');
    const button = e.target.closest('[data-act]');
    try {
      if (adopt) { check(await supabase.from('badge_patrol_choices').upsert({ patrol_id: adopt.dataset.adopt, season, badge: adopt.dataset.badge, updated_at: new Date().toISOString() }, { onConflict: 'patrol_id,season' })); patrolChoices.set(adopt.dataset.adopt, adopt.dataset.badge); paint(); return; }
      if (!button) return;
      const act = button.dataset.act;
      if (act === 'copy-script') { await navigator.clipboard.writeText(formScript()); notice = 'Script copié.'; paint(); }
      else if (act === 'download-script') downloadText(formScript(), 'creer-formulaire-badges.gs', 'text/plain;charset=utf-8');
      else if (act === 'download-archive') downloadText('\uFEFF' + buildArchiveCsv({ scouts, choices, patrolChoices, actions, patrolName, target: BADGE_TARGET_DEGREES }), `archive-badges-${season}.csv`, 'text/csv;charset=utf-8');
      else if (act === 'cleanup') { await cleanup(); paint(); }
      else if (act === 'pick-file') root.querySelector('#bdg-file').click();
      else if (act === 'cancel-import') { importState = null; notice = ''; paint(); }
      else if (act === 'apply-import') { await applyImport(); paint(); }
    } catch (error) { notice = error.message || 'Action impossible.'; paint(); }
  });

  root.addEventListener('change', async e => {
    const t = e.target;
    try {
      if (t.matches('#bdg-patrol')) { filter.patrol = t.value; paint(); }
      else if (t.matches('#bdg-status')) { filter.status = t.value; paint(); }
      else if (t.matches('[data-patrol-badge]')) {
        if (t.value) check(await supabase.from('badge_patrol_choices').upsert({ patrol_id: t.dataset.patrolBadge, season, badge: t.value, updated_at: new Date().toISOString() }, { onConflict: 'patrol_id,season' }));
        else check(await supabase.from('badge_patrol_choices').delete().eq('patrol_id', t.dataset.patrolBadge).eq('season', season));
        if (t.value) patrolChoices.set(t.dataset.patrolBadge, t.value); else patrolChoices.delete(t.dataset.patrolBadge);
        paint();
      } else if (t.matches('[data-match]')) {
        const m = importState.matches[Number(t.dataset.match)];
        m.scoutId = t.value || null;
        paint();
      } else if (t.matches('#bdg-file') && t.files[0]) {
        const file = t.files[0]; t.value = '';
        const parsed = parseResponses(await readFile(file));
        importState = { matches: matchResponses(parsed.responses, scouts, patrolName), summary: { count: parsed.responses.length, duplicates: parsed.duplicates } };
        notice = ''; paint();
      }
    } catch (error) { notice = error.message || 'Action impossible.'; paint(); }
  });

  if (await load()) paint();
}
