// Résumé de l'accueil, calculé uniquement depuis les données réelles.
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

export function taskSummary(tasks, today) {
  const open = tasks.filter(t => t.status !== 'done');
  return {
    open: open.length,
    urgent: open.filter(t => t.priority === 'urgent').length,
    late: open.filter(t => t.due_date && t.due_date < today).length
  };
}

export function homeSentence({ open, urgent, late }) {
  if (!open) return 'Aucune tâche en attente pour toi.';
  const details = [late ? `${late} en retard` : '', urgent ? plural(urgent, 'urgente', 'urgentes') : ''].filter(Boolean).join(' et ');
  return `${plural(open, 'tâche ouverte', 'tâches ouvertes')} pour toi${details ? `, dont ${details}` : ''}.`;
}

// Premiers pas d'un nouveau chef : chaque étape reflète l'état réel ; la carte disparaît quand tout est fait.
export function firstSteps({ profileComplete, inSeason, hasRole, season }) {
  return [
    { done: profileComplete, label: 'Compléter ton profil', hint: 'Prénom, nom et totem.', view: 'Mon profil', action: 'Ouvrir mon profil' },
    { done: inSeason, label: `T’inscrire à la saison ${season}`, hint: 'Coche la saison dans ton profil.', view: 'Mon profil', action: 'Choisir ma saison' },
    { done: hasRole, label: 'Prendre au moins un rôle', hint: 'Coche ta colonne dans le tableau des rôles.', view: 'Paramètres', action: 'Choisir mes rôles' }
  ];
}

// Ordre utile : en retard, urgent, puis échéance la plus proche ; sans date en dernier.
export function sortOpenTasks(tasks, today) {
  const rank = t => t.due_date && t.due_date < today ? 0 : t.priority === 'urgent' ? 1 : 2;
  return tasks.filter(t => t.status !== 'done').sort((a, b) => rank(a) - rank(b) || (a.due_date || '9999').localeCompare(b.due_date || '9999'));
}

// Rendez-vous à venir, y compris ceux de plusieurs jours déjà commencés (un camp en cours reste affiché).
export const upcoming = (events, today) => events.filter(e => (e.ends_at || e.starts_at) >= today);
