// Construiește datele demo în memorie, fără bază de date. Aceeași dată `now` produce același
// scenariu, iar testele pot verifica regulile de business înainte să scriem ceva în MongoDB.
import { DateTime } from 'luxon';
import mongoose from 'mongoose';
import { TIME_ZONE } from '../config/constants.js';
import { isMembershipUsable } from '../services/membership.rules.js';
import { buildClassesFromTemplates } from '../services/schedule.rules.js';
import { addHours, overlaps } from '../utils/time.js';

const PAST_WEEKS = 2; // istoric, pentru prezență și statistici
const FUTURE_WEEKS = 4; // săptămâna curentă + următoarele 3
const newId = () => new mongoose.Types.ObjectId();
const addDays = (date, days) => addHours(date, days * 24);

const PLANS = [
  { code: 'monthly', name: 'Lunar', description: 'Intrări nelimitate timp de 30 de zile.', priceBani: 18000, durationDays: 30, entries: null },
  { code: 'entries12', name: '12 intrări', description: '12 clase la alegere, în 90 de zile.', priceBani: 24000, durationDays: 90, entries: 12 },
  { code: 'student', name: 'Student', description: 'Intrări nelimitate timp de 30 de zile, preț redus.', priceBani: 13000, durationDays: 30, entries: null },
];

// example.com este un domeniu rezervat: nu putem trimite din greșeală e-mailuri unor oameni reali.
const STAFF = [
  { key: 'admin', name: 'Alexandra Admin', role: 'admin' },
  { key: 'elena', name: 'Elena Dumitrescu', role: 'trainer', bio: 'Instructor de yoga și pilates.' },
  { key: 'radu', name: 'Radu Ionescu', role: 'trainer', bio: 'Antrenor de crossfit și antrenament funcțional.' },
  { key: 'sorina', name: 'Sorina Marin', role: 'trainer', bio: 'Instructor de spinning și zumba.' },
];

// startedDaysAgo: când a început abonamentul. plan: null = membru fără abonament.
const MEMBERS = [
  { key: 'ana', name: 'Ana Popescu', plan: 'monthly', startedDaysAgo: 21 },
  { key: 'mihai', name: 'Mihai Georgescu', plan: 'entries12', startedDaysAgo: 21, maxCharged: 7 },
  { key: 'ioana', name: 'Ioana Stan', plan: 'student', startedDaysAgo: 21 },
  { key: 'expirat', name: 'Victor Expirat', plan: 'monthly', startedDaysAgo: 35 },
  { key: 'faraintrari', name: 'Dan Fărăintrări', plan: 'entries12', startedDaysAgo: 30, maxCharged: 12, pastOnly: true },
  { key: 'nou', name: 'Nora Nou', plan: null },
  { key: 'andrei', name: 'Andrei Luca', plan: 'monthly', startedDaysAgo: 14 },
  { key: 'bianca', name: 'Bianca Tudor', plan: 'student', startedDaysAgo: 10 },
  { key: 'cristi', name: 'Cristi Neagu', plan: 'monthly', startedDaysAgo: 7 },
  { key: 'diana', name: 'Diana Matei', plan: 'student', startedDaysAgo: 18 },
  { key: 'george', name: 'George Pavel', plan: 'monthly', startedDaysAgo: 5 },
  { key: 'larisa', name: 'Larisa Voicu', plan: 'student', startedDaysAgo: 3 },
];

// weekday: 1 = luni ... 7 = duminică. Joi, Crossfit și Zumba se suprapun intenționat (săli diferite),
// ca să putem demonstra refuzul rezervărilor suprapuse.
const TEMPLATES = [
  { title: 'Yoga de dimineață', type: 'yoga', trainer: 'elena', room: 'Sala Zen', capacity: 12, weekday: 1, startTime: '08:00', durationMinutes: 60 },
  { title: 'Crossfit', type: 'crossfit', trainer: 'radu', room: 'Sala Forță', capacity: 10, weekday: 1, startTime: '18:00', durationMinutes: 60 },
  { title: 'Spinning', type: 'spinning', trainer: 'sorina', room: 'Sala Cycling', capacity: 10, weekday: 1, startTime: '19:15', durationMinutes: 45 },
  { title: 'Pilates', type: 'pilates', trainer: 'elena', room: 'Sala Zen', capacity: 10, weekday: 2, startTime: '18:00', durationMinutes: 60 },
  { title: 'Zumba', type: 'zumba', trainer: 'sorina', room: 'Sala Mare', capacity: 20, weekday: 2, startTime: '19:15', durationMinutes: 60 },
  { title: 'Antrenament funcțional', type: 'functional', trainer: 'radu', room: 'Sala Forță', capacity: 4, weekday: 3, startTime: '18:00', durationMinutes: 60 },
  { title: 'Yoga de seară', type: 'yoga', trainer: 'elena', room: 'Sala Zen', capacity: 12, weekday: 3, startTime: '19:15', durationMinutes: 75 },
  { title: 'Crossfit', type: 'crossfit', trainer: 'radu', room: 'Sala Forță', capacity: 10, weekday: 4, startTime: '18:00', durationMinutes: 60 },
  { title: 'Zumba', type: 'zumba', trainer: 'sorina', room: 'Sala Mare', capacity: 20, weekday: 4, startTime: '18:30', durationMinutes: 60 },
  { title: 'Spinning', type: 'spinning', trainer: 'sorina', room: 'Sala Cycling', capacity: 10, weekday: 5, startTime: '18:00', durationMinutes: 45 },
  { title: 'Antrenament funcțional', type: 'functional', trainer: 'radu', room: 'Sala Forță', capacity: 4, weekday: 6, startTime: '10:00', durationMinutes: 60 },
  { title: 'Yoga de weekend', type: 'yoga', trainer: 'elena', room: 'Sala Zen', capacity: 12, weekday: 7, startTime: '10:00', durationMinutes: 75 },
];

export function buildDemoData({ now, passwordHash }) {
  const userIds = {};
  const users = [...STAFF, ...MEMBERS].map(({ key, name, role = 'member', bio }) => {
    userIds[key] = newId();
    return { _id: userIds[key], name, email: `${key}@example.com`, passwordHash, role, bio };
  });

  const plans = PLANS.map((plan) => ({ _id: newId(), ...plan }));

  const memberships = MEMBERS.filter((member) => member.plan).map((member) => {
    const plan = plans.find((p) => p.code === member.plan);
    const startsAt = addDays(now, -member.startedDaysAgo);
    return {
      _id: newId(),
      user: userIds[member.key],
      plan: plan._id,
      planName: plan.name,
      priceBani: plan.priceBani,
      startsAt,
      endsAt: addDays(startsAt, plan.durationDays),
      entriesTotal: plan.entries,
      entriesLeft: plan.entries,
      createdAt: startsAt,
    };
  });

  const templates = TEMPLATES.map((t) => ({ _id: newId(), ...t, trainer: userIds[t.trainer] }));
  const classes = buildClassesFromTemplates(templates, addDays(now, -7 * PAST_WEEKS), PAST_WEEKS + FUTURE_WEEKS)
    .map((c) => ({ _id: newId(), ...c, bookedCount: 0, waitlistCount: 0 }));

  const bookings = [];
  const waitlist = [];
  const calendars = new Map(users.map((u) => [u._id, []])); // clasele deja rezervate de fiecare membru
  const membershipOf = new Map(memberships.map((m) => [m.user, m]));

  /** Aceleași verificări pe care le va face serviciul de rezervări la pasul 5. */
  function canBook(userId, gymClass) {
    const membership = membershipOf.get(userId);
    return (
      Boolean(membership) &&
      isMembershipUsable(membership, gymClass.startsAt) &&
      !calendars.get(userId).some((other) => overlaps(other, gymClass))
    );
  }

  /** Rezervarea a fost făcută cu 2 zile înainte, dar nu în viitor și nu înainte de abonament. */
  function bookedAt(membership, gymClass) {
    const latest = Math.min(addDays(gymClass.startsAt, -2).getTime(), addHours(now, -1).getTime());
    return new Date(Math.max(latest, membership.startsAt.getTime()));
  }

  function book(userId, gymClass) {
    if (gymClass.bookedCount >= gymClass.capacity || !canBook(userId, gymClass)) return false;
    const membership = membershipOf.get(userId);
    const limited = membership.entriesLeft !== null;
    if (limited) membership.entriesLeft -= 1;
    gymClass.bookedCount += 1;
    calendars.get(userId).push(gymClass);

    let attendance = 'unmarked';
    if (gymClass.endsAt <= now) attendance = bookings.length % 6 === 5 ? 'absent' : 'present';
    bookings.push({
      _id: newId(),
      user: userId,
      gymClass: gymClass._id,
      membership: membership._id,
      status: 'booked',
      entryCharged: limited,
      attendance,
      createdAt: bookedAt(membership, gymClass),
    });
    return true;
  }

  /** Rezervare anulată cu `hoursBefore` ore înainte de clasă; sub 2 ore, intrarea se pierde. */
  function addCancelled(userId, gymClass, hoursBefore) {
    const membership = membershipOf.get(userId);
    const late = hoursBefore < 2;
    const charged = late && membership.entriesLeft !== null;
    if (charged) membership.entriesLeft -= 1;
    bookings.push({
      _id: newId(),
      user: userId,
      gymClass: gymClass._id,
      membership: membership._id,
      status: 'cancelled',
      entryCharged: charged,
      cancelledAt: addHours(gymClass.startsAt, -hoursBefore),
      lateCancellation: late,
      cancelReason: 'member',
      attendance: 'unmarked',
      createdAt: bookedAt(membership, gymClass),
    });
  }

  const past = classes.filter((c) => c.endsAt <= now);
  const upcoming = classes.filter((c) => c.startsAt > now && c.startsAt < addDays(now, 8));
  const memberIds = MEMBERS.filter((m) => !m.pastOnly && !m.maxCharged).map((m) => userIds[m.key]);

  // 1. Clasa plină cu listă de așteptare: prima clasă mică aflată la peste o zi distanță.
  const fullClass = upcoming.find((c) => c.capacity === 4 && c.startsAt > addDays(now, 1));
  for (const userId of memberIds) {
    if (book(userId, fullClass)) continue;
    if (waitlist.length < 2 && canBook(userId, fullClass)) {
      waitlist.push({
        _id: newId(),
        user: userId,
        gymClass: fullClass._id,
        status: 'waiting',
        createdAt: addHours(now, waitlist.length - 3), // ordine clară: al doilea vine după primul
      });
      fullClass.waitlistCount += 1;
    }
  }

  // 2. Mihai: o anulare la timp (intrarea returnată) și una târzie (intrarea consumată).
  addCancelled(userIds.mihai, past.at(-1), 24);
  addCancelled(userIds.mihai, past.at(-2), 1);

  // 3. Membrii cu 12 intrări: rezervăm până la numărul dorit de intrări consumate.
  for (const member of MEMBERS.filter((m) => m.maxCharged)) {
    const membership = membershipOf.get(userIds[member.key]);
    const used = () => membership.entriesTotal - membership.entriesLeft;
    // Mihai are și rezervări viitoare; ultimele două clase trecute sunt cele anulate mai sus.
    const candidates = member.pastOnly ? past : [...upcoming.slice(0, 3), ...past.slice(0, -2)];
    for (const gymClass of candidates) {
      if (used() < member.maxCharged) book(userIds[member.key], gymClass);
    }
  }

  // 4. Restul claselor: grad de ocupare variat, în funcție de tip, ca statisticile să aibă ce arăta.
  const popularity = { yoga: 0.8, pilates: 0.6, spinning: 0.9, crossfit: 0.7, zumba: 0.5, functional: 1 };
  [...past, ...upcoming].forEach((gymClass, index) => {
    if (gymClass === fullClass) return;
    const wanted = Math.round(memberIds.length * popularity[gymClass.type]);
    for (let i = 0; i < wanted; i += 1) book(memberIds[(index + i) % memberIds.length], gymClass);
  });

  // 5. Jurnalul Anei: o înregistrare la 5 zile, ca graficele de progres să aibă ce arăta.
  const weights = [68.4, 68.1, 67.9, 67.2, 67.4, 66.8, 66.3];
  const progress = weights.map((weightKg, i) => ({
    user: userIds.ana,
    date: DateTime.fromJSDate(addDays(now, (i - weights.length) * 5), { zone: TIME_ZONE }).toISODate(),
    weightKg,
    workoutMinutes: 35 + ((i * 20) % 45),
  }));

  return { users, plans, memberships, templates, classes, bookings, waitlist, progress };
}
