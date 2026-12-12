// Défi vélo : classement (vues publiques du site vélo, comme le widget) et appels à la fonction de validation.
import { CYCLING } from '../config/cycling.config.js';

export const PERIODS = [['semaine', 'Cette semaine'], ['mois', 'Ce mois-ci'], ['tout', 'Depuis le début']];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function periodRange(period, now = new Date()) {
  if (period === 'mois') return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: iso(new Date(now.getFullYear(), now.getMonth() + 1, 0)) };
  if (period === 'tout') return { from: null, to: null };
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  return { from: iso(monday), to: iso(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6)) };
}

const isStaffPatrol = p => Boolean(p) && (p.category === 'staff' || /staff|chef/i.test(p.name || ''));

// Même calcul que le widget du site vélo : km validés par période, classement patrouilles et scouts (staff exclu des scouts).
export function computeRanking({ profiles, activities, patrols }, period, now = new Date()) {
  const { from, to } = periodRange(period, now);
  const patrolById = new Map(patrols.map(p => [p.id, p]));
  const kmByUser = new Map();
  let total = 0;
  for (const a of activities) {
    if (from && (a.ride_date < from || a.ride_date > to)) continue;
    const km = Number(a.km) || 0;
    kmByUser.set(a.user_id, (kmByUser.get(a.user_id) || 0) + km);
    total += km;
  }
  const mainStaff = patrols.find(p => ['staff troupe', 'staff'].includes((p.name || '').trim().toLowerCase())) || null;
  const patrolKm = new Map(), scouts = [];
  for (const profile of profiles) {
    const km = kmByUser.get(profile.id) || 0, patrol = patrolById.get(profile.patrol_id) || null;
    const staff = isStaffPatrol(patrol) || (!patrol && Boolean(profile.is_admin));
    const pid = patrol ? patrol.id : staff && mainStaff ? mainStaff.id : null;
    if (pid) patrolKm.set(pid, (patrolKm.get(pid) || 0) + km);
    if (!staff && km > 0) scouts.push({ name: profile.totem || profile.full_name || 'Scout', sub: patrol?.name || '', km });
  }
  const byKm = (a, b) => b.km - a.km || a.name.localeCompare(b.name, 'fr');
  return {
    total,
    patrols: patrols.map(p => ({ name: p.name, sub: isStaffPatrol(p) ? 'Staff' : '', km: patrolKm.get(p.id) || 0 })).filter(p => p.km > 0).sort(byKm),
    scouts: scouts.sort(byKm)
  };
}

async function api(path) {
  const response = await fetch(`${CYCLING.supabaseUrl}/rest/v1/${path}`, { headers: { apikey: CYCLING.publishableKey, Authorization: `Bearer ${CYCLING.publishableKey}` } });
  if (!response.ok) throw new Error(`Site vélo indisponible (HTTP ${response.status})`);
  return response.json();
}

export async function fetchCyclingData() {
  const [profiles, activities, patrols] = await Promise.all([
    api('profiles_public?select=id,full_name,totem,patrol_id,is_admin'),
    api('activities_public?select=user_id,km,ride_date&status=eq.approved'),
    api('patrols?select=id,name,category')
  ]);
  return { profiles, activities, patrols };
}

// Appel de la fonction de validation (le jeton de la session Staff prouve l'identité ; le droit est vérifié côté site vélo).
export async function callValidation(accessToken, payload) {
  const response = await fetch(`${CYCLING.supabaseUrl}/functions/v1/${CYCLING.validationFunction}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}`, apikey: CYCLING.publishableKey },
    body: JSON.stringify(payload)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Erreur ${response.status}`);
  return data;
}
