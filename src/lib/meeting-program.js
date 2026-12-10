// Programme de réunion = document de l'événement (nom, lien, note). Règles pures, testées.
export const PROGRAM_WINDOW_DAYS = 7;

// Clé qui identifie un chef dans « responsible_names » : son totem, à défaut son nom affiché.
export const responsibleKey = person => String(person?.totem || person?.name || person?.display_name || '').trim();

export function isResponsible(event, person) {
  const key = responsibleKey(person);
  return Boolean(key) && (event?.responsible_names || []).includes(key);
}

const addDaysISO = (iso, days) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// Réunions que la personne gère, qui ont lieu dans les 7 prochains jours (aujourd'hui compris)
// et dont ni le nom ni le lien du document ne sont encore renseignés : ce sont celles auxquelles on peut lier un programme.
export function programCandidates(events, person, today, days = PROGRAM_WINDOW_DAYS) {
  const limit = addDaysISO(today, days);
  return (events || [])
    .filter(e => (e.ends_at || e.starts_at) >= today && e.starts_at <= limit && !e.file_url && !e.file_name && isResponsible(e, person))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at) || String(a.starts_time || '').localeCompare(String(b.starts_time || '')));
}

export const isHttpUrl = value => /^https?:\/\/\S+$/i.test(String(value || '').trim());
