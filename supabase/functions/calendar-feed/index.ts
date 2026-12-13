// Fonction Edge publique (verify_jwt = false) : sert un calendrier iCalendar à partir d'un jeton secret.
//   ?token=…                  → calendrier du staff (RPC calendar_feed_events)
//   ?token=…&audience=scouts  → horaires des scouts (RPC scout_schedule_feed : type, dates, heure, lieu, note uniquement)
// Variables fournies par Supabase : SUPABASE_URL, SUPABASE_ANON_KEY.
// Réglages optionnels : CALENDAR_NAME, SCOUT_CALENDAR_NAME.
import { buildCalendarIcs } from '../_shared/calendar-ics.js';

const rpc = (name: string, body: unknown) => fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/${name}`, {
  method: 'POST',
  headers: {
    apikey: Deno.env.get('SUPABASE_ANON_KEY')!,
    Authorization: `Bearer ${Deno.env.get('SUPABASE_ANON_KEY')}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(body)
});

const ics = (body: string, filename: string, cache: string) => new Response(body, {
  headers: {
    'Content-Type': 'text/calendar; charset=utf-8',
    'Cache-Control': cache,
    'Content-Disposition': `inline; filename="${filename}"`
  }
});

Deno.serve(async (request) => {
  const params = new URL(request.url).searchParams;
  const token = params.get('token') ?? '';
  if (token.length < 32) return new Response('Not found', { status: 404 });

  if (params.get('audience') === 'scouts') {
    const response = await rpc('scout_schedule_feed', { p_token: token, p_days_back: 60 });
    if (!response.ok) return new Response('Not found', { status: 404 });
    const rows = await response.json();
    const events = rows.map((row: Record<string, unknown>) => ({
      id: row.uid, title: row.kind, starts_at: row.starts_at, ends_at: row.ends_at, starts_time: row.starts_time,
      ends_time: row.ends_time, all_day: row.all_day, location: row.location, notes: row.note
    }));
    return ics(buildCalendarIcs(events, Deno.env.get('SCOUT_CALENDAR_NAME') ?? 'Horaires scouts'), 'horaires-scouts.ics', 'public, max-age=300');
  }

  const response = await rpc('calendar_feed_events', { p_token: token });
  if (!response.ok) return new Response('Not found', { status: 404 });
  const events = await response.json();
  return ics(buildCalendarIcs(events, Deno.env.get('CALENDAR_NAME') ?? 'Calendrier du staff'), 'calendrier-staff.ics', 'private, max-age=300');
});
