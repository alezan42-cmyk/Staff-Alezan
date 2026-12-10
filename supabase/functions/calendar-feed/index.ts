// Fonction Edge publique (verify_jwt = false) : sert le calendrier au format iCalendar à partir d'un jeton secret.
// Variables fournies automatiquement par Supabase : SUPABASE_URL, SUPABASE_ANON_KEY.
// Réglage optionnel : CALENDAR_NAME (nom affiché dans l'application Calendrier).
import { buildCalendarIcs } from '../_shared/calendar-ics.js';

Deno.serve(async (request) => {
  const token = new URL(request.url).searchParams.get('token') ?? '';
  if (token.length < 32) return new Response('Not found', { status: 404 });
  const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/calendar_feed_events`, {
    method: 'POST',
    headers: {
      apikey: Deno.env.get('SUPABASE_ANON_KEY')!,
      Authorization: `Bearer ${Deno.env.get('SUPABASE_ANON_KEY')}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ p_token: token })
  });
  if (!response.ok) return new Response('Not found', { status: 404 });
  const events = await response.json();
  return new Response(buildCalendarIcs(events, Deno.env.get('CALENDAR_NAME') ?? 'Calendrier du staff'), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Cache-Control': 'private, max-age=300',
      'Content-Disposition': 'inline; filename="calendrier-staff.ics"'
    }
  });
});
