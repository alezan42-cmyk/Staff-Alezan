// Rappel Web Push (appelé chaque jour par pg_cron) : « Vous avez <réunion> du <date> à préparer ».
// Concerne les réunions des 7 prochains jours dont ni le nom ni le lien du programme ne sont renseignés,
// et seulement leurs responsables. Authentifié par le secret `cron_secret` (en-tête x-cron-secret).
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const WINDOW_DAYS = 7;
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const brusselsToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Brussels' });
const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

Deno.serve(async req => {
  try {
    const { data: secret } = await admin.from('app_secrets').select('value').eq('name', 'cron_secret').maybeSingle();
    const given = req.headers.get('x-cron-secret') ?? '';
    if (!secret?.value || given.length !== secret.value.length || given !== secret.value) return json(401, { error: 'Non autorisé.' });

    const { data: keys } = await admin.from('push_config').select('public_key,private_key').eq('id', 1).maybeSingle();
    if (!keys) return json(200, { reminded: 0, sent: 0, note: 'Aucune notification activée pour le moment.' });
    webpush.setVapidDetails(Deno.env.get('SUPABASE_URL')!, keys.public_key, keys.private_key);

    const today = brusselsToday();
    const { data: events } = await admin.from('calendar_events')
      .select('id,title,starts_at,starts_time,responsible_names')
      .gte('starts_at', today).lte('starts_at', addDays(today, WINDOW_DAYS))
      .is('file_url', null).is('file_name', null).is('program_reminded_at', null);
    const due = (events ?? []).filter(e => (e.responsible_names ?? []).length);
    if (!due.length) return json(200, { reminded: 0, sent: 0 });

    const { data: chefs } = await admin.from('profiles').select('id,display_name,totem').eq('role', 'chef');
    const idsByKey = new Map<string, string[]>();
    for (const c of chefs ?? []) {
      const key = (c.totem || '').trim() || c.display_name;
      idsByKey.set(key, [...(idsByKey.get(key) ?? []), c.id]);
    }

    let reminded = 0, sent = 0; const dead: string[] = [];
    for (const event of due) {
      const userIds = [...new Set(event.responsible_names.flatMap((n: string) => idsByKey.get(n) ?? []))];
      if (!userIds.length) continue;
      const { data: subs } = await admin.from('push_subscriptions').select('id,endpoint,p256dh,auth').in('user_id', userIds);
      if (!subs?.length) continue;
      const when = new Date(`${event.starts_at}T12:00:00`).toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Brussels' });
      const payload = JSON.stringify({
        title: 'Rappel · programme à préparer',
        body: `Vous avez « ${event.title} » du ${when} à préparer.`.slice(0, 200),
        url: '#/accueil',
        tag: `reminder-${event.id}`,
      });
      let ok = 0;
      await Promise.all(subs.map(async s => {
        try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 }); ok++; }
        catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) dead.push(s.id); }
      }));
      if (ok) { sent += ok; reminded++; await admin.from('calendar_events').update({ program_reminded_at: new Date().toISOString() }).eq('id', event.id); }
    }
    if (dead.length) await admin.from('push_subscriptions').delete().in('id', dead);
    return json(200, { reminded, sent });
  } catch (e) {
    console.error(e);
    return json(500, { error: 'Rappel impossible pour le moment.' });
  }
});
