// Dates d'événements récurrents. Calculs en UTC à midi : insensibles aux changements d'heure.
const toDate = iso => new Date(`${iso}T12:00:00Z`);
export const addDays = (iso, days) => {
  const date = toDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
export const daysBetween = (fromIso, toIso) => Math.round((toDate(toIso) - toDate(fromIso)) / 86400000);

// Toutes les dates de début de `startIso` à `untilIso` (incluse), tous les `stepDays` jours.
// Lève une erreur au-delà de `max` occurrences, pour éviter une saisie erronée (ex. année 2062).
export function repeatDates(startIso, untilIso, stepDays, max = 60) {
  if (!(stepDays >= 1)) throw new Error('Pas de répétition invalide.');
  if (untilIso < startIso) throw new Error('La fin de répétition doit être postérieure au premier événement.');
  const dates = [];
  for (let day = startIso; day <= untilIso; day = addDays(day, stepDays)) {
    dates.push(day);
    if (dates.length > max) throw new Error(`Trop d’occurrences (maximum ${max}). Raccourcis la période.`);
  }
  return dates;
}
