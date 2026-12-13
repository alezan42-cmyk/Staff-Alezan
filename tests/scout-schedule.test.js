import test from 'node:test';
import assert from 'node:assert/strict';
import { scoutFeedUrl, toWebcal } from '../src/lib/scout-schedule.js';
import { buildCalendarIcs } from '../supabase/functions/_shared/calendar-ics.js';

test('lien d’abonnement agenda des scouts', () => {
  const url = scoutFeedUrl('https://x.supabase.co', 'tok');
  assert.equal(url, 'https://x.supabase.co/functions/v1/calendar-feed?token=tok&audience=scouts');
  assert.equal(toWebcal(url).slice(0, 25), 'webcal://x.supabase.co/fu');
});
test('ICS scouts : seulement type, lieu, note ; uid stable et opaque', () => {
  const ics = buildCalendarIcs([{ id: 'abc123', title: 'Réunion', starts_at: '2027-01-16', ends_at: '2027-01-16', starts_time: '14:00:00', ends_time: '17:00:00', location: 'Local', notes: 'Apporter une gourde' }], 'Horaires scouts');
  assert.match(ics, /UID:abc123@staff-portal/);
  assert.match(ics, /SUMMARY:Réunion/);
  assert.match(ics, /DESCRIPTION:Apporter une gourde/);
  assert.doesNotMatch(ics, /Responsables|URL:/);
});
