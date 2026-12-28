// API-ul lucrează în UTC. Aici datele sunt convertite în și din ora Bucureștiului,
// indiferent de fusul orar al dispozitivului.
import { DateTime } from 'luxon';

export const ZONE = 'Europe/Bucharest';
export const WEEKDAYS = ['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'];

export const local = (iso) => DateTime.fromISO(iso, { zone: ZONE }).setLocale('ro');
export const nowLocal = () => DateTime.now().setZone(ZONE).setLocale('ro');

export const formatTime = (iso) => local(iso).toFormat('HH:mm');
export const formatDay = (iso) => local(iso).toFormat('cccc, d LLLL');
export const formatDate = (iso) => local(iso).toFormat('d LLL yyyy');

/** Transformă data și ora din formular ("2027-01-11", "18:00") în ISO UTC. */
export const toUtcIso = (date, time) => DateTime.fromISO(`${date}T${time}`, { zone: ZONE }).toUTC().toISO();

/** Intervalul [început, sfârșit) în formatul cerut de API. */
export const range = (from, to) => ({ from: from.toUTC().toISO(), to: to.toUTC().toISO() });
export const weekRange = (weekStart) => range(weekStart, weekStart.plus({ weeks: 1 }));

/** "4 ian. – 10 ian. 2027" */
export const weekLabel = (weekStart) =>
  `${weekStart.toFormat('d LLL')} – ${weekStart.plus({ days: 6 }).toFormat('d LLL yyyy')}`;
