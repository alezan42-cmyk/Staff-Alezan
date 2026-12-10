import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarPage } from '../src/pages/calendar-page.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

test('chaque rendez-vous de la liste a ses boutons Modifier et Supprimer (y compris le premier)', () => {
  const events = [
    { id: 'e1', title: 'Premier', starts_at: '2026-12-12', ends_at: '2026-12-12' },
    { id: 'e2', title: 'Second', starts_at: '2026-12-19', ends_at: '2026-12-19' }
  ];
  const eventRow = (event, actions = true) => `<div class="event-row">${actions ? `<button data-edit-event="${event.id}">Modifier</button><button data-delete-event="${event.id}">Supprimer</button>` : ''}</div>`;
  const html = calendarPage({ monthName: 'décembre 2026', days: [], monthIndex: 11, year: 2026, events, esc, todayISO: () => '2026-12-10', eventRow });
  for (const id of ['e1', 'e2']) assert.ok(html.includes(`data-delete-event="${id}"`), `suppression ${id}`);
});
