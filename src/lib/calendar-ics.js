import { buildCalendarIcs } from '../../supabase/functions/_shared/calendar-ics.js';

export { buildCalendarIcs };

export function downloadCalendarIcs(events, calendarName) {
  const blob = new Blob([buildCalendarIcs(events, calendarName)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'calendrier-staff.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
