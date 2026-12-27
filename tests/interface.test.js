import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { textOnAccent, contrast } from '../src/lib/theme.js';
import { THEME_PRESETS } from '../src/config/theme.config.js';
import { taskSummary, homeSentence, firstSteps, sortOpenTasks, upcoming } from '../src/lib/home-summary.js';
import { firstStepsMarkup } from '../src/components/first-steps.js';
import { authErrorMessage } from '../src/lib/auth-errors.js';
import { authPage } from '../src/pages/auth-page.js';
import { flowSteps, identityErrors } from '../src/pages/welcome-flow.js';
import { fullLogoMarkup } from '../src/lib/branding.js';
import { matchesFilter } from '../src/pages/task-pages.js';
import { WELCOME } from '../src/config/onboarding.config.js';
import { VIEW_PATHS } from '../src/config/staff.config.js';
import { NAV_GROUPS, MOBILE_TABS, VIEW_ICONS, ROLE_ICONS, TOOL_ICONS } from '../src/config/navigation.config.js';
import { iconNames } from '../src/components/icons.js';
import { navGroups, isCurrent } from '../src/lib/navigation.js';
import { searchItems } from '../src/lib/search.js';

test('texte sur l’accent : lisible quel que soit le thème du staff', () => {
  for (const theme of [...THEME_PRESETS, { primary: '#173f82', accent: '#101010' }, { primary: '#173f82', accent: '#ffffff' }, { primary: '#444444', accent: '#777777' }])
    assert.ok(contrast(textOnAccent(theme), theme.accent) >= 4.5, JSON.stringify(theme));
});

test('résumé de l’accueil : ouvertes, urgentes, en retard', () => {
  const tasks = [
    { status: 'todo', priority: 'urgent', due_date: '2026-01-01' },
    { status: 'doing', priority: 'normal', due_date: '2026-01-10' },
    { status: 'done', priority: 'urgent', due_date: '2025-01-01' }
  ];
  assert.deepEqual(taskSummary(tasks, '2026-01-10'), { open: 2, urgent: 1, late: 1 });
  assert.equal(homeSentence({ open: 2, urgent: 1, late: 1 }), '2 tâches ouvertes pour toi, dont 1 en retard et 1 urgente.');
  assert.equal(homeSentence({ open: 0, urgent: 0, late: 0 }), 'Aucune tâche en attente pour toi.');
});

test('premiers pas : un seul bouton à la fois, carte absente quand tout est fait', () => {
  const html = firstStepsMarkup(firstSteps({ profileComplete: true, inSeason: false, hasRole: false, season: '2026-2027' }));
  assert.equal(html.match(/<button/g).length, 1);
  assert.match(html, /1 \/ 3/);
  assert.equal(firstStepsMarkup(firstSteps({ profileComplete: true, inSeason: true, hasRole: true, season: '2026-2027' })), '');
});

test('connexion : erreurs en français et champs d’inscription masqués au départ', () => {
  assert.match(authErrorMessage({ message: 'Invalid login credentials' }), /incorrect/);
  assert.match(authErrorMessage({ message: 'User already registered' }), /existe déjà/);
  assert.equal(authErrorMessage({ message: 'Erreur propre au staff' }), 'Erreur propre au staff');
  const html = authPage({ staffName: 'X', season: '', configured: true });
  for (const id of ['display-name', 'staff-code', 'display-name-label', 'staff-code-label']) assert.match(html, new RegExp(`id="${id}"[^>]* hidden`));
});

test('menu : chaque entrée mène à une page et a une icône existante', () => {
  const views = [...NAV_GROUPS.flatMap(g => [...g.items, ...(g.webDeveloper || [])]), ...MOBILE_TABS.map(([view]) => view)].filter(v => !v.startsWith('@'));
  for (const view of views) { assert.ok(VIEW_PATHS[view], view); assert.ok(iconNames.includes(VIEW_ICONS[view]), view); }
  for (const name of [...Object.values(ROLE_ICONS), ...Object.values(TOOL_ICONS)]) assert.ok(iconNames.includes(name), name);
  assert.ok(MOBILE_TABS.length <= 4);
});

test('menu : rôles de la personne, Web developer réservé, groupe vide masqué', () => {
  const none = navGroups({ roles: [], isWebDeveloper: false }), all = navGroups({ roles: [{ id: '1', slug: 'inconnu', name: 'Nouveau rôle' }], isWebDeveloper: true });
  assert.ok(!none.some(g => g.label === 'Mes rôles') && !none.flatMap(g => g.items).some(i => i.view === 'Web developer'));
  assert.deepEqual(all.find(g => g.label === 'Mes rôles').items, [{ view: 'role:1', label: 'Nouveau rôle', icon: 'star' }]);
  const split = navGroups({ roles: [], otherRoles: [{ id: '2', slug: 'photos', name: 'Photos' }], isWebDeveloper: true });
  assert.equal(split.find(g => g.label === 'Autres rôles').items[0].icon, 'camera');
  assert.ok(all.flatMap(g => g.items).some(i => i.view === 'Web developer') && isCurrent('Outils', 'tool:pilotis'));
});

test('recherche : accents ignorés, tous les mots requis, début du titre d’abord', () => {
  const items = [{ title: 'Réunion de staff', text: 'local' }, { title: 'Préparer la réunion' }, { title: 'Équipe', quick: true }];
  assert.deepEqual(searchItems(items, 'REUNION').map(i => i.title), ['Réunion de staff', 'Préparer la réunion']);
  assert.deepEqual(searchItems(items, 'reunion local').map(i => i.title), ['Réunion de staff']);
  assert.deepEqual(searchItems(items, 'introuvable'), []);
  assert.deepEqual(searchItems(items, ' ').map(i => i.title), ['Équipe']);
});

test('accueil : ordre des tâches et événement en cours conservé', () => {
  const t = (id, status, priority, due_date) => ({ id, status, priority, due_date });
  assert.deepEqual(sortOpenTasks([t('d', 'todo', 'normal', null), t('c', 'todo', 'normal', '2026-02-01'), t('b', 'todo', 'urgent', '2026-03-01'), t('a', 'doing', 'normal', '2026-01-01'), t('x', 'done', 'urgent', '2026-01-01')], '2026-01-10').map(x => x.id), ['a', 'b', 'c', 'd']);
  assert.equal(upcoming([{ starts_at: '2026-07-01', ends_at: '2026-07-15' }, { starts_at: '2026-06-01' }], '2026-07-10').length, 1);
});

test('portail privé : aucune page indexable', () => {
  assert.match(readFileSync('index.html', 'utf8'), /name="robots" content="noindex/);
  assert.match(readFileSync('public/_headers', 'utf8'), /^\/\*\n\s+X-Robots-Tag: noindex/);
  assert.doesNotMatch(readFileSync('public/robots.txt', 'utf8'), /^Disallow: \/\s*$/m);
});

test('nouveau chef : seules les étapes utiles, champs obligatoires, pages finales existantes', () => {
  assert.deepEqual(flowSteps({ canNotify: true, roles: [{}] }), ['welcome', 'identity', 'season', 'roles', 'notify', 'finish']);
  assert.deepEqual(flowSteps({ canNotify: false, roles: [] }), ['welcome', 'identity', 'season', 'finish']);
  assert.deepEqual(identityErrors({ first_name: 'A', last_name: ' ', totem: '' }), ['last_name', 'totem']);
  for (const [name, , , view] of WELCOME.finish) assert.ok(iconNames.includes(name) && VIEW_PATHS[view]);
});

test('logo : par défaut présent, remplacé par celui du staff, adresse échappée', () => {
  for (const file of ['logo.svg', 'logo-mark.svg']) assert.match(readFileSync(`public/${file}`, 'utf8'), /^<svg/);
  assert.match(fullLogoMarkup(null, 'X'), /src="logo\.svg"/);
  assert.match(fullLogoMarkup('https://a/"x', 'X'), /src="https:\/\/a\/&quot;x"/);
});

test('filtres de tâches', () => {
  assert.ok(matchesFilter({ status: 'doing' }, 'active') && !matchesFilter({ status: 'done' }, 'active') && matchesFilter({ status: 'done' }, 'all') && matchesFilter({ status: 'done' }, 'done'));
});
