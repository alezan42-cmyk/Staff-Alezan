// Logique pure des badges : avancées en degrés, votes de patrouille, import des réponses du formulaire,
// script de création du formulaire. Aucun accès réseau ni DOM : testable.
import { BADGES, BADGE_REGIONS } from '../config/badges.catalog.js';

export const norm = value => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// « Art (Wuta) », « Bien-être », « bienetre » → id du badge ; plusieurs badges ou inconnu → null.
export function badgeIdFromText(text, badges = BADGES) {
  const key = norm(String(text ?? '').replace(/\(.*?\)/g, ''));
  if (!key) return null;
  const compact = key.replace(/ /g, '');
  const found = Object.values(badges).find(b => norm(b.label).replace(/ /g, '') === compact || b.id === compact);
  return found ? found.id : null;
}

// Une réponse peut contenir plusieurs badges séparés par des virgules (le formulaire n'en demande qu'un).
export function answerBadges(text, badges = BADGES) {
  const parts = String(text ?? '').split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
  const ids = parts.map(p => badgeIdFromText(p, badges));
  return { ids: ids.filter(Boolean), multiple: parts.length > 1, unknown: parts.filter((p, i) => !ids[i]) };
}

export const badgeLabel = (id, badges = BADGES) => badges[id]?.label || id || '';
export const regionOf = (id, badges = BADGES, regions = BADGE_REGIONS) => regions.find(r => r.id === badges[id]?.region) || null;

// ── Avancée d'un badge ───────────────────────────────────────────────────────
// rows : lignes badge_actions d'un scout pour ce badge ({ action_key, degrees }). Les actions « required » comptent d'office.
export function badgeProgress(badgeId, rows, target = 360, badges = BADGES) {
  const badge = badges[badgeId];
  if (!badge) return { degrees: 0, base: 0, target, percent: 0, complete: false, remaining: target, done: new Set() };
  const base = badge.actions.filter(a => a.required).reduce((n, a) => n + (a.degrees || 0), 0);
  const done = new Set(rows.map(r => r.action_key));
  const earned = rows.reduce((n, r) => n + (Number(r.degrees) || 0), 0);
  const degrees = base + earned;
  return { degrees, base, target, percent: Math.min(100, Math.round((degrees / target) * 100)), complete: degrees >= target, remaining: Math.max(0, target - degrees), done };
}

// Objectif d'un scout : un badge personnel complet + le badge de sa patrouille complet (deux badges différents).
export function scoutStatus({ personal, patrolBadge, actionsByBadge, target = 360, badges = BADGES }) {
  const part = badge => (badge ? { badge, ...badgeProgress(badge, actionsByBadge[badge] || [], target, badges) } : null);
  const p = part(personal), q = part(patrolBadge);
  const sameBadge = Boolean(personal && personal === patrolBadge);
  return { personal: p, patrol: q, sameBadge, goalReached: Boolean(p?.complete && q?.complete && !sameBadge), missing: [!p && 'badge personnel', !q && 'badge de patrouille'].filter(Boolean) };
}

// ── Votes de patrouille ──────────────────────────────────────────────────────
// choices : Map scout_id → { patrol_vote }. Renvoie pour chaque patrouille les votes triés et le(s) badge(s) en tête.
export function patrolVotes(scouts, choices, patrols) {
  return patrols.map(patrol => {
    const members = scouts.filter(s => s.patrol_id === patrol.id);
    const tally = new Map();
    for (const scout of members) {
      const vote = choices.get(scout.id)?.patrol_vote;
      if (!vote) continue;
      if (!tally.has(vote)) tally.set(vote, []);
      tally.get(vote).push(scout.id);
    }
    const votes = [...tally].map(([badge, ids]) => ({ badge, count: ids.length, scoutIds: ids })).sort((a, b) => b.count - a.count || badgeLabel(a.badge).localeCompare(badgeLabel(b.badge), 'fr-BE'));
    const best = votes[0]?.count || 0;
    return { patrol, members, votes, top: votes.filter(v => v.count === best && best > 0).map(v => v.badge), voters: votes.reduce((n, v) => n + v.count, 0) };
  });
}

// ── Import des réponses du formulaire ────────────────────────────────────────
const toTime = value => {
  if (value instanceof Date) return value.getTime();
  const fr = String(value ?? '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (fr) return Date.UTC(+fr[3], +fr[2] - 1, +fr[1], +fr[4], +fr[5], +(fr[6] || 0));
  const t = Date.parse(String(value ?? '').replace(' ', 'T'));
  return Number.isNaN(t) ? 0 : t;
};

// matrix : lignes du tableur (première ligne = en-têtes). Les colonnes sont repérées par leur titre ;
// les colonnes d'aide ajoutées à droite (formules de décompte) et les lignes sans nom sont ignorées.
export function parseResponses(matrix, badges = BADGES) {
  if (!matrix?.length) throw new Error('Le fichier est vide.');
  const headers = matrix[0].map(norm);
  const find = test => headers.findIndex(test);
  const col = {
    name: find(h => h.startsWith('nom') || h.includes('totem')),
    patrol: find(h => h.startsWith('patrouille')),
    personal: find(h => h.includes('badge personnel')),
    vote: find(h => h.includes('badge de patrouille')),
    time: find(h => h.startsWith('horodateur') || h.startsWith('timestamp'))
  };
  const missing = Object.entries({ 'Nom/Totem': col.name, Patrouille: col.patrol, 'Badge personnel': col.personal, 'Badge de patrouille': col.vote }).filter(([, i]) => i < 0).map(([n]) => n);
  if (missing.length) throw new Error(`Colonnes introuvables : ${missing.join(', ')}. Importe le tableur des réponses du formulaire.`);
  const latest = new Map();
  let ignored = 0;
  matrix.slice(1).forEach((row, index) => {
    const name = String(row[col.name] ?? '').trim();
    if (!name) { ignored++; return; }
    const personal = answerBadges(row[col.personal], badges), vote = answerBadges(row[col.vote], badges);
    const entry = {
      name, patrol: String(row[col.patrol] ?? '').trim(), rowNumber: index + 2, time: col.time >= 0 ? toTime(row[col.time]) : 0,
      personal: personal.ids.length === 1 && !personal.multiple ? personal.ids[0] : null,
      vote: vote.ids.length === 1 && !vote.multiple ? vote.ids[0] : null,
      issues: [personal.multiple && 'plusieurs badges personnels', vote.multiple && 'plusieurs badges de patrouille', ...personal.unknown.map(u => `badge inconnu « ${u} »`), ...vote.unknown.map(u => `badge inconnu « ${u} »`)].filter(Boolean)
    };
    const key = `${norm(name)}|${norm(entry.patrol)}`;
    const previous = latest.get(key);
    if (!previous || entry.time >= previous.time) latest.set(key, { ...entry, replaced: previous ? previous.replaced + 1 : 0 });
    else previous.replaced++;
  });
  return { responses: [...latest.values()], ignored, duplicates: [...latest.values()].reduce((n, r) => n + r.replaced, 0) };
}

const samePatrol = (a, b) => {
  const x = norm(a).replace(/^les /, ''), y = norm(b).replace(/^les /, '');
  return Boolean(x && y && (x === y || x.includes(y) || y.includes(x)));
};
const scoutKeys = scout => [scout.totem, scout.first_name, `${scout.first_name || ''} ${scout.last_name || ''}`, `${scout.last_name || ''} ${scout.first_name || ''}`, scout.name].map(norm).filter(Boolean);
const scoutTokens = scout => new Set([scout.totem, scout.first_name, scout.last_name, scout.name].flatMap(v => norm(v).split(' ')).filter(Boolean));

// Associe chaque réponse à un scout du roster. status : ok (nom/totem exact) · probable (mots du nom contenus) · ambiguous · unmatched.
export function matchResponses(responses, scouts, patrolName = () => '') {
  return responses.map(response => {
    const key = norm(response.name);
    const narrow = list => (list.length > 1 ? (list.filter(s => samePatrol(patrolName(s), response.patrol)).length ? list.filter(s => samePatrol(patrolName(s), response.patrol)) : list) : list);
    let list = narrow(scouts.filter(s => scoutKeys(s).includes(key)));
    let status = list.length === 1 ? 'ok' : list.length > 1 ? 'ambiguous' : 'unmatched';
    if (!list.length && key) {
      const tokens = key.split(' ');
      list = narrow(scouts.filter(s => { const t = scoutTokens(s); return tokens.every(w => t.has(w)); }));
      status = list.length === 1 ? 'probable' : list.length > 1 ? 'ambiguous' : 'unmatched';
    }
    return { response, candidates: list.map(s => s.id), scoutId: list.length === 1 ? list[0].id : null, status };
  });
}

// ── Formulaire Google (script Apps Script à coller dans script.google.com) ───
export function buildFormScript({ title, patrols, badges = BADGES, regions = BADGE_REGIONS }) {
  const j = value => JSON.stringify(value);
  const badgeChoices = regions.flatMap(r => r.badges.map(id => `${badges[id].label} (${r.label})`));
  return `// Crée le formulaire « ${title.replace(/\*\//g, '')} » et le tableur des réponses.
// Mode d'emploi : script.google.com › Nouveau projet › colle ce code › Exécuter « creerFormulaireBadges » › autorise l'accès.
// Les liens (formulaire à envoyer aux scouts, tableur des réponses) apparaissent dans le journal d'exécution.
function creerFormulaireBadges() {
  const titre = ${j(title)};
  const form = FormApp.create(titre);
  form.setDescription('Choisis ton badge personnel (tu le réalises seul) et vote pour le badge que ta patrouille réalisera ensemble. Le badge de patrouille doit être différent de ton badge personnel.');
  form.addTextItem().setTitle('Nom/Totem').setRequired(true);
  form.addListItem().setTitle('Patrouille').setChoiceValues(${j(patrols)}).setRequired(true);
  const badges = ${j(badgeChoices)};
  form.addListItem().setTitle('Badge Personnel (Tu le fais donc seul)').setChoiceValues(badges).setRequired(true);
  form.addListItem().setTitle('Badge de Patrouille (Vous le faites en patrouille, votez pour votre préféré : celui qui a le plus de votes dans la patrouille sera fait en patrouille)').setHelpText('Vote pour un badge différent de ton « Badge Personnel ».').setChoiceValues(badges).setRequired(true);
  const reponses = SpreadsheetApp.create(titre + ' (réponses)');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, reponses.getId());
  Logger.log('Formulaire à envoyer aux scouts : ' + form.getPublishedUrl());
  Logger.log('Modifier le formulaire : ' + form.getEditUrl());
  Logger.log('Tableur des réponses (à importer dans le site) : ' + reponses.getUrl());
}
`;
}

// ── Fin d'année : rappel et archive avant nettoyage ──────────────────────────
// Saison « 2026-2027 » : le rappel apparaît dès le mois `reminderMonth` de 2027 (et reste ensuite).
export function cleanupDue(season, todayISO, reminderMonth = 6) {
  const m = /^(\d{4})-(\d{4})$/.exec(String(season || ''));
  if (!m) return false;
  return String(todayISO) >= `${m[2]}-${String(reminderMonth).padStart(2, '0')}-01`;
}

const csvCell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
// Archive CSV (une ligne par scout × badge) : avancée en degrés, pour garder une trace avant suppression.
export function buildArchiveCsv({ scouts, choices, patrolChoices, actions, patrolName, target = 360, badges = BADGES }) {
  const lines = [['Scout', 'Patrouille', 'Type', 'Badge', 'Degrés', 'Objectif', 'Validé'].map(csvCell).join(';')];
  for (const s of scouts) {
    const personal = choices.get(s.id)?.personal_badge, patrol = patrolChoices.get(s.patrol_id);
    for (const [type, badge] of [['Personnel', personal], ['Patrouille', patrol]]) {
      if (!badge) continue;
      const p = badgeProgress(badge, actions.filter(a => a.scout_id === s.id && a.badge === badge), target, badges);
      lines.push([s.totem || s.name, patrolName(s), type, badgeLabel(badge, badges), p.degrees, target, p.complete ? 'oui' : 'non'].map(csvCell).join(';'));
    }
  }
  return lines.join('\n');
}
