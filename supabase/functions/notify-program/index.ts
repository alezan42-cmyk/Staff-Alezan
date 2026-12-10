// Notifications Web Push du staff.
//  - { action: "key" }                      -> clé publique VAPID (créée automatiquement au premier appel)
//  - { event_id: "<uuid>" }                -> prévient tout le staff que le programme (document) d'une réunion est posté
// Seuls les responsables de l'événement (ou le développeur web) peuvent déclencher l'envoi.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MIN_DELAY_MS = 60_000;

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

async function vapid() {
  const { data } = await admin.from('push_config').select('public_key,private_key').eq('id', 1).maybeSingle();
  if (data) return { publicKey: data.public_key as string, privateKey: data.private_key as string };
  const keys = webpush.generateVAPIDKeys();
  const { error } = await admin.from('push_config').insert({ id: 1, public_key: keys.publicKey, private_key: keys.privateKey });
  if (error) { // création concurrente : on relit
    const again = await admin.from('push_config').select('public_key,private_key').eq('id', 1).single();
    return { publicKey: again.data!.public_key as string, privateKey: again.data!.private_key as string };
  }
  return keys;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /i, '');
    const { data: auth } = await admin.auth.getUser(token);
    const user = auth?.user;
    if (!user) return json(401, { error: 'Connexion requise.' });
    const { data: me } = await admin.from('profiles').select('role,display_name,totem').eq('id', user.id).single();
    if (me?.role !== 'chef') return json(403, { error: 'Accès réservé au staff.' });

    const body = await req.json().catch(() => ({}));
    const keys = await vapid();
    if (body.action === 'key') return json(200, { publicKey: keys.publicKey });

    if (!UUID.test(String(body.event_id ?? ''))) return json(400, { error: 'Événement invalide.' });
    const { data: event } = await admin.from('calendar_events')
      .select('id,title,starts_at,starts_time,responsible_names,audience_ids,file_name,file_url,program_notified_at').eq('id', body.event_id).single();
    if (!event) return json(404, { error: 'Événement introuvable.' });
    const { data: dev } = await admin.from('web_developers').select('user_id').eq('user_id', user.id).maybeSingle();
    const myKey = (me.totem || '').trim() || me.display_name;
    if (!dev && !(event.responsible_names ?? []).includes(myKey)) return json(403, { error: 'Réservé aux responsables de la réunion.' });

    if (!event.file_url && !event.file_name) return json(404, { error: 'Aucun programme n’est joint à cette réunion.' });
    if (event.program_notified_at && Date.now() - new Date(event.program_notified_at).getTime() < MIN_DELAY_MS)
      return json(429, { error: 'Une notification vient déjà d’être envoyée. Réessaie dans une minute.' });
    await admin.from('calendar_events').update({ program_notified_at: new Date().toISOString() }).eq('id', event.id);

    const { data: chefs } = await admin.from('profiles').select('id').eq('role', 'chef').neq('id', user.id);
    // Événement personnel : seules les personnes ciblées sont prévenues.
    const audience: string[] = event.audience_ids ?? [];
    const ids = (chefs ?? []).map(c => c.id).filter(id => !audience.length || audience.includes(id));
    const { data: subs } = ids.length
      ? await admin.from('push_subscriptions').select('id,endpoint,p256dh,auth').in('user_id', ids)
      : { data: [] };

    webpush.setVapidDetails(Deno.env.get('SUPABASE_URL')!, keys.publicKey, keys.privateKey);
    const when = new Date(`${event.starts_at}T12:00:00`).toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Brussels' });
    const payload = JSON.stringify({
      title: `Programme posté · ${event.title}`.slice(0, 120),
      body: `${when}${event.starts_time ? ` · ${String(event.starts_time).slice(0, 5)}` : ''}${event.file_name ? ` · ${event.file_name}` : ''}`.slice(0, 200),
      url: '#/calendrier',
      tag: `program-${event.id}`,
    });

    let sent = 0; const dead: string[] = [];
    await Promise.all((subs ?? []).map(async s => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.push(s.id);
      }
    }));
    if (dead.length) await admin.from('push_subscriptions').delete().in('id', dead);
    return json(200, { sent, devices: (subs ?? []).length, removed: dead.length });
  } catch (e) {
    console.error(e);
    return json(500, { error: 'Envoi impossible pour le moment.' });
  }
});
