// Conversii între ora locală a clubului (Europe/Bucharest) și UTC.
import { DateTime } from 'luxon';
import { TIME_ZONE } from '../config/constants.js';

/** Luni, ora 00:00 (ora României), din săptămâna în care se află data primită. */
export function startOfLocalWeek(date) {
  return DateTime.fromJSDate(date, { zone: TIME_ZONE }).startOf('week');
}

/** Exemplu: (luni, 2, 1, '18:30') -> marțea din săptămâna următoare, la 18:30 ora României, ca Date în UTC. */
export function localSlotToUtc(monday, weekday, weekOffset, startTime) {
  const [hour, minute] = startTime.split(':').map(Number);
  // Adunăm zile calendaristice, nu câte 24 de ore: ora rămâne 18:30 și după trecerea la ora de vară/iarnă.
  return monday
    .plus({ days: weekOffset * 7 + weekday - 1 })
    .set({ hour, minute })
    .toJSDate();
}

export function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60_000);
}

export function addHours(date, hours) {
  return addMinutes(date, hours * 60);
}

/** Două intervale se suprapun dacă fiecare începe înainte ca celălalt să se termine. */
export function overlaps(a, b) {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}
