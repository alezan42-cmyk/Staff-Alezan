// Générateur iCalendar partagé : utilisé par le site (téléchargement .ics) et par la fonction Edge calendar-feed.
// Fichier sans dépendance ni accès DOM (compatible navigateur et Deno).
const icsEscape = value => String(value || '')
  .replace(/\\/g, '\\\\')
  .replace(/;/g, '\\;')
  .replace(/,/g, '\\,')
  .replace(/\r?\n/g, '\\n');

const compactDate = value => String(value || '').replaceAll('-', '');
const compactTime = value => {
  const [hours = '09', minutes = '00', seconds = '00'] = String(value || '09:00').split(':');
  return `${hours.padStart(2,'0')}${minutes.padStart(2,'0')}${seconds.padStart(2,'0')}`;
};
const minutesOfDay = value => {
  const [hours = '0', minutes = '0'] = String(value || '').split(':');
  return Number(hours) * 60 + Number(minutes);
};
const nextDate = value => {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
};

function eventDateTime(date, time) {
  return time ? `DTSTART:${compactDate(date)}T${compactTime(time)}` : `DTSTART;VALUE=DATE:${compactDate(date)}`;
}

export function buildCalendarIcs(events, calendarName = 'Calendrier du staff') {
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Staff Portal//Calendrier//FR',
    'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsEscape(calendarName)}`,
    'X-WR-TIMEZONE:Europe/Brussels', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'
  ];
  for (const event of events) {
    const start = event.starts_time || null;
    let endDate = event.ends_at || event.starts_at;
    let end = event.ends_time || (start ? `${String((Number(start.slice(0, 2)) + 1) % 24).padStart(2, '0')}:${start.slice(3, 5)}` : null);
    if (start && end && endDate === event.starts_at && minutesOfDay(end) <= minutesOfDay(start)) endDate = nextDate(event.starts_at);
    lines.push('BEGIN:VEVENT', `UID:${event.id}@staff-portal`, `DTSTAMP:${new Date().toISOString().replaceAll('-', '').replaceAll(':', '').replace(/\.\d{3}/, '')}`,
      eventDateTime(event.starts_at, start),
      start ? `DTEND:${compactDate(endDate)}T${compactTime(end)}` : `DTEND;VALUE=DATE:${compactDate(nextDate(endDate))}`,
      `SUMMARY:${icsEscape(event.title)}`);
    if (event.location) lines.push(`LOCATION:${icsEscape(event.location)}`);
    const details = [event.notes, event.photo_url ? `Album photos : ${event.photo_url}` : '', event.responsible_names?.length ? `Responsables : ${event.responsible_names.join(', ')}` : '', event.file_url ? `${event.file_name || 'Document lié'} : ${event.file_url}` : ''].filter(Boolean).join('\n');
    if (details) lines.push(`DESCRIPTION:${icsEscape(details)}`);
    if (event.file_url || event.photo_url) lines.push(`URL:${icsEscape(event.file_url || event.photo_url)}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}
