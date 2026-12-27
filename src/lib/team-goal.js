// Objectif commun : un seul compteur pour tout le staff. Aucun score ni nom par personne, volontairement.
import { TEAM_GOAL } from '../config/team-goal.config.js';
import { addDays } from './recurrence.js';

const isDay = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '');

export function parseGoal(raw) {
  try {
    const value = typeof raw === 'string' ? JSON.parse(raw) : raw, title = String(value?.title || '').trim();
    if (!title || !isDay(value.date)) return null;
    return { title: title.slice(0, 80), date: value.date, reward: String(value.reward || '').trim().slice(0, 120), since: isDay(value.since) ? value.since : null };
  } catch { return null; }
}

// Tâches qui comptent : à rendre avant la date visée, encore ouvertes ou terminées pendant la période.
function goalTasks(tasks, { date, since }) {
  if (!date) return tasks;
  const window = addDays(date, -TEAM_GOAL.windowDays), from = since && since < window ? since : window;
  return tasks.filter(task => task.due_date && task.due_date <= date && (task.status !== 'done' || String(task.completed_at || '').slice(0, 10) >= from));
}

export function teamGoal({ custom, tasks, events, today }) {
  const build = goal => {
    const list = goalTasks(tasks, goal), done = list.filter(task => task.status === 'done').length;
    return { ...goal, tasks: list, done, total: list.length, left: list.length - done, percent: list.length ? Math.round(done / list.length * 100) : 0 };
  };
  if (custom && custom.date >= today) return build({ ...custom, custom: true });
  const next = events.filter(event => event.starts_at >= today && !event.audience_ids?.length).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  for (const event of next) {
    const goal = build({ title: `Prêts pour « ${event.title} »`, date: event.starts_at, reward: '', custom: false });
    if (goal.total >= TEAM_GOAL.minTasks) return goal;
  }
  return build({ title: 'Toutes les tâches de la saison', date: null, reward: '', custom: false });
}

const count = (n, one, many) => `${n} ${n > 1 ? many : one}`;
export function goalSentence({ done, total, left }) {
  if (!total) return 'Aucune tâche à préparer d’ici là. Ajoutes-en une avec sa date.';
  if (!left) return `${total > 1 ? `Les ${total} tâches sont terminées` : 'La tâche est terminée'}. Bravo à tout le staff !`;
  if (!done) return `${count(left, 'tâche à préparer', 'tâches à préparer')} ensemble. La première allume le feu.`;
  return `${count(done, 'tâche terminée', 'tâches terminées')} ensemble, encore ${left}${left <= done ? ' : plus de la moitié est faite' : ''}.`;
}

// Tâches ouvertes de l'objectif confiées à d'autres : les plus proches de l'échéance d'abord.
export function helpWanted(goal, myTaskIds) {
  return goal.tasks.filter(task => task.status !== 'done' && !myTaskIds.has(task.id))
    .sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999')).slice(0, TEAM_GOAL.helpCount);
}

export const doneThisWeek = (tasks, today) => tasks.filter(task => task.status === 'done' && String(task.completed_at || '').slice(0, 10) > addDays(today, -7)).length;
