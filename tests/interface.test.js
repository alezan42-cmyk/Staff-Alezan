import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { textOnAccent, contrast } from '../src/lib/theme.js';
import { THEME_PRESETS } from '../src/config/theme.config.js';
import { taskSummary, homeSentence, firstSteps } from '../src/lib/home-summary.js';
import { firstStepsMarkup } from '../src/components/first-steps.js';
import { authErrorMessage } from '../src/lib/auth-errors.js';
import { authPage } from '../src/pages/auth-page.js';
import { NAV_MAIN, NAV_MANAGE, VIEW_PATHS } from '../src/config/staff.config.js';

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

test('menu : chaque entrée correspond à une page', () => {
  for (const view of [...NAV_MAIN, ...NAV_MANAGE]) assert.ok(view === '@roles' || VIEW_PATHS[view], view);
});

test('portail privé : aucune page indexable', () => {
  assert.match(readFileSync('index.html', 'utf8'), /name="robots" content="noindex/);
  assert.match(readFileSync('public/_headers', 'utf8'), /^\/\*\n\s+X-Robots-Tag: noindex/);
  assert.doesNotMatch(readFileSync('public/robots.txt', 'utf8'), /^Disallow: \/\s*$/m);
});
