// Feux du staff : chaque échéance a le sien et il grandit avec ses tâches. Une tâche terminée y reste.
// Aucun score ni nom par personne, volontairement.
import { TEAM_GOAL } from '../config/team-goal.config.js';
import { addDays } from './recurrence.js';

const isDay = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '');
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export function parseGoal(raw) {
  try {
    const value = typeof raw === 'string' ? JSON.parse(raw) : raw, title = String(value?.title || '').trim();
    if (!title || !isDay(value.date)) return null;
    return { title: title.slice(0, 80), date: value.date, reward: String(value.reward || '').trim().slice(0, 120), since: isDay(value.since) ? value.since : null };
  } catch { return null; }
}

function build(fire, list) {
  const tasks = list.slice().sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999') || String(a.title).localeCompare(String(b.title), 'fr-BE'));
  const done = tasks.filter(task => task.status === 'done').length, next = tasks.find(task => task.status !== 'done' && task.due_date)?.due_date;
  return { reward: '', ...fire, tasks, done, total: tasks.length, left: tasks.length - done, percent: tasks.length ? Math.round(done / tasks.length * 100) : 0, order: next || fire.date || '9999' };
}

// Objectif choisi : toutes les tâches à rendre avant sa date, ouvertes ou terminées pendant la période.
function customFire(custom, tasks) {
  const window = addDays(custom.date, -TEAM_GOAL.windowDays), from = custom.since && custom.since < window ? custom.since : window;
  return build({ ...custom, id: 'custom', kind: 'custom' }, tasks.filter(task => task.due_date && task.due_date <= custom.date && (task.status !== 'done' || String(task.completed_at || '').slice(0, 10) >= from)));
}

// Une tâche va dans le feu de son événement, sinon dans celui du mois de sa date, sinon dans « Sans date ».
// Un feu reste allumé jusqu'à son échéance, même quand tout est fait. Passé cette date, il disparaît s'il ne reste rien à faire.
export function teamFires({ custom, tasks, events, today }) {
  const byId = new Map(events.map(event => [event.id, event])), groups = new Map();
  for (const task of tasks) {
    const event = byId.get(task.event_id), month = task.due_date?.slice(0, 7);
    const fire = event ? { id: event.id, kind: 'event', title: event.title, date: event.starts_at, end: event.ends_at || event.starts_at }
      : month ? { id: month, kind: 'month', title: `Fin ${MONTHS[Number(month.slice(5)) - 1]}`, date: addDays(`${addDays(`${month}-28`, 4).slice(0, 7)}-01`, -1) }
      : { id: 'none', kind: 'none', title: 'Sans date', date: null };
    if (!groups.has(fire.id)) groups.set(fire.id, { fire, list: [] });
    groups.get(fire.id).list.push(task);
  }
  const fires = [...groups.values()].map(({ fire, list }) => build(fire, list)).filter(fire => fire.left || fire.date && (fire.end || fire.date) >= today)
    .sort((a, b) => a.order.localeCompare(b.order));
  return custom && custom.date >= today ? [customFire(custom, tasks), ...fires] : fires;
}

// Feu ouvert : celui choisi, sinon l'objectif du staff, sinon la prochaine échéance qui a encore des tâches.
export const pickFire = (fires, id) => fires.find(fire => fire.id === id) || fires.find(fire => fire.kind === 'custom') || fires.find(fire => fire.left) || fires[0] || null;

const count = (n, one, many) => `${n} ${n > 1 ? many : one}`;
export function goalSentence({ done, total, left }) {
  if (!total) return 'Aucune tâche à préparer d’ici là. Ajoutes-en une avec sa date.';
  if (!left) return `${total > 1 ? `Les ${total} tâches sont terminées` : 'La tâche est terminée'}. Bravo à tout le staff !`;
  if (!done) return `${count(left, 'tâche à préparer', 'tâches à préparer')} ensemble. La première allume le feu.`;
  return `${count(done, 'tâche terminée', 'tâches terminées')} ensemble, encore ${left}${left <= done ? ' : la moitié est faite' : ''}.`;
}

export const doneThisWeek = (tasks, today) => tasks.filter(task => task.status === 'done' && String(task.completed_at || '').slice(0, 10) > addDays(today, -7)).length;
