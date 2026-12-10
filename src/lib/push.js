// Notifications Web Push : service worker, abonnement de cet appareil, état.
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

export function registerServiceWorker() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

// 'unsupported' | 'install-needed' (iPhone hors écran d'accueil) | 'denied' | 'default' | 'granted'
export function pushState() {
  if (!pushSupported()) return isIos() && !isStandalone() ? 'install-needed' : 'unsupported';
  return Notification.permission;
}

function keyToBytes(base64url) {
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64url.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

export async function currentSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

export async function enablePush(supabase, userId) {
  if (pushState() === 'install-needed') throw new Error('Sur iPhone, ajoute d’abord le site à l’écran d’accueil (Partager → Sur l’écran d’accueil), puis ouvre-le depuis cette icône.');
  if (!pushSupported()) throw new Error('Ce navigateur ne gère pas les notifications.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Les notifications sont bloquées. Autorise-les dans les réglages du navigateur ou de l’application.');
  const { data, error } = await supabase.functions.invoke('notify-program', { body: { action: 'key' } });
  if (error || !data?.publicKey) throw new Error('Impossible de récupérer la clé de notification.');
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(data.publicKey) });
  const json = sub.toJSON();
  const { error: saveError } = await supabase.from('push_subscriptions').upsert({
    user_id: userId, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth, user_agent: navigator.userAgent.slice(0, 200),
  }, { onConflict: 'endpoint' });
  if (saveError) throw new Error(saveError.message);
}

export async function disablePush(supabase) {
  const sub = await currentSubscription();
  if (!sub) return;
  await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe();
}
