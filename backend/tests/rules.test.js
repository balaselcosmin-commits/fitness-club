import { describe, expect, it } from 'vitest';
import { getMembershipState } from '../src/services/membership.rules.js';
import { buildClassesFromTemplates } from '../src/services/schedule.rules.js';
import { overlaps } from '../src/utils/time.js';

const d = (iso) => new Date(iso);

describe('Starea abonamentului', () => {
  const base = { startsAt: d('2026-12-01T00:00Z'), endsAt: d('2026-12-31T00:00Z'), entriesLeft: null, cancelledAt: null };

  it.each([
    ['active', {}, '2026-12-15T00:00Z'],
    ['active', { entriesLeft: 1 }, '2026-12-15T00:00Z'],
    ['no_entries', { entriesLeft: 0 }, '2026-12-15T00:00Z'],
    ['upcoming', {}, '2026-11-30T23:59Z'],
    ['expired', {}, '2026-12-31T00:00Z'],
    ['cancelled', { cancelledAt: d('2026-12-02T00:00Z') }, '2026-12-15T00:00Z'],
  ])('%s %o la %s', (expected, changes, at) => {
    expect(getMembershipState({ ...base, ...changes }, d(at))).toBe(expected);
  });
});

describe('Generarea claselor din șablon', () => {
  const template = { _id: 't1', title: 'Yoga', type: 'yoga', weekday: 1, startTime: '18:00', durationMinutes: 60 };

  it('păstrează ora locală la trecerea la ora de vară (28 martie 2027)', () => {
    const classes = buildClassesFromTemplates([template], d('2027-03-24T12:00Z'), 2);
    expect(classes.map((c) => c.startsAt.toISOString())).toEqual([
      '2027-03-22T16:00:00.000Z', // UTC+2
      '2027-03-29T15:00:00.000Z', // UTC+3
    ]);
    expect(classes[0].endsAt.toISOString()).toBe('2027-03-22T17:00:00.000Z');
  });

  it('alege săptămâna după ora României, nu după UTC', () => {
    // Duminică 22:30 UTC este deja luni 00:30 în România
    const [first] = buildClassesFromTemplates([template], d('2027-01-10T22:30Z'), 1);
    expect(first.startsAt.toISOString()).toBe('2027-01-11T16:00:00.000Z');
  });
});

describe('Suprapunerea intervalelor', () => {
  const slot = (start, end) => ({ startsAt: d(`2027-01-11T${start}Z`), endsAt: d(`2027-01-11T${end}Z`) });

  it('clasele parțial suprapuse sunt detectate, cele consecutive nu', () => {
    expect(overlaps(slot('10:00', '11:00'), slot('10:30', '11:30'))).toBe(true);
    expect(overlaps(slot('10:00', '11:00'), slot('11:00', '12:00'))).toBe(false);
  });
});
