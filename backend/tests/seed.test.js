import bcrypt from 'bcrypt';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Booking, GymClass, Membership, User, WaitlistEntry } from '../src/models/index.js';
import { buildDemoData } from '../src/seed/demoData.js';
import { assertSeedAllowed, seedDatabase } from '../src/seed/seedDatabase.js';
import { isMembershipUsable } from '../src/services/membership.rules.js';
import { overlaps } from '../src/utils/time.js';
import { connectTestDb, disconnectTestDb } from './helpers/db.js';

const HOUR = 3_600_000;

/** Perechile de clase care se suprapun; un singur expect pe listă este mult mai rapid decât unul pe pereche. */
const overlappingPairs = (classes) =>
  classes.flatMap((a, i) => classes.slice(i + 1).filter((b) => overlaps(a, b)).map((b) => [a, b]));

// Scenariul depinde de ziua rulării, deci îl verificăm pentru fiecare oră relevantă din săptămână,
// inclusiv în săptămânile în care se schimbă ora.
const moments = ['2027-01-11', '2027-03-22', '2026-10-19'].flatMap((monday) =>
  Array.from({ length: 28 }, (_, i) => new Date(new Date(`${monday}T00:30Z`).getTime() + i * 6 * HOUR)),
);

describe('Datele demo respectă regulile de business', () => {
  it.each(moments.map((m) => [m.toISOString(), m]))('la %s', (_, now) => {
    const data = buildDemoData({ now, passwordHash: 'x' });
    const classById = new Map(data.classes.map((c) => [c._id, c]));
    const userByEmail = (key) => data.users.find((u) => u.email === `${key}@example.com`)._id;
    const active = data.bookings.filter((b) => b.status === 'booked');

    for (const c of data.classes) {
      expect(c.bookedCount).toBe(active.filter((b) => b.gymClass === c._id).length);
      expect(c.bookedCount).toBeLessThanOrEqual(c.capacity);
    }

    // Același antrenor sau aceeași sală nu pot avea două clase simultan
    const conflicts = overlappingPairs(data.classes).filter(([a, b]) => a.room === b.room || a.trainer === b.trainer);
    expect(conflicts).toEqual([]);

    for (const m of data.memberships) {
      const own = data.bookings.filter((b) => b.membership === m._id);
      if (m.entriesTotal === null) expect(own.some((b) => b.entryCharged)).toBe(false);
      else expect(m.entriesTotal - m.entriesLeft).toBe(own.filter((b) => b.entryCharged).length);

      for (const b of own) {
        const { startsAt, endsAt } = classById.get(b.gymClass);
        expect(b.user).toBe(m.user);
        expect(isMembershipUsable({ ...m, entriesLeft: null }, startsAt)).toBe(true);
        expect(b.createdAt < startsAt && b.createdAt <= now).toBe(true);
        expect(b.attendance !== 'unmarked').toBe(b.status === 'booked' && endsAt <= now);
        if (b.status === 'cancelled') {
          expect(b.cancelledAt >= b.createdAt && b.cancelledAt <= now).toBe(true);
          expect(b.lateCancellation).toBe(startsAt - b.cancelledAt < 2 * HOUR);
        }
      }

      const ownClasses = own.filter((b) => b.status === 'booked').map((b) => classById.get(b.gymClass));
      expect(overlappingPairs(ownClasses)).toEqual([]);
    }

    // Scenariile pe care vrem să le arătăm la susținere
    const left = (key) => data.memberships.find((m) => m.user === userByEmail(key)).entriesLeft;
    expect(left('faraintrari')).toBe(0);
    expect(left('mihai')).toBe(5);
    expect(data.waitlist).toHaveLength(2);
    const full = classById.get(data.waitlist[0].gymClass);
    expect(full.bookedCount).toBe(full.capacity);
    expect(full.waitlistCount).toBe(2);
    expect(full.startsAt > now).toBe(true);
    for (const w of data.waitlist) {
      expect(active.some((b) => b.user === w.user && b.gymClass === full._id)).toBe(false);
    }
  });
});

describe('Protecțiile scriptului', () => {
  const ok = { nodeEnv: 'development', dbName: 'fitness-club', password: 'parola-test' };

  it('refuză producția, altă bază și o parolă lipsă', () => {
    expect(() => assertSeedAllowed(ok)).not.toThrow();
    expect(() => assertSeedAllowed({ ...ok, nodeEnv: 'production' })).toThrow('production');
    expect(() => assertSeedAllowed({ ...ok, dbName: 'alta' })).toThrow('alta');
    expect(() => assertSeedAllowed({ ...ok, password: '' })).toThrow('SEED_PASSWORD');
  });
});

describe('Încărcarea în MongoDB', () => {
  const options = { nodeEnv: 'test', password: 'parola-test' };

  // Baza temporară din memorie; numele este cel cerut de protecția scriptului.
  beforeAll(() => connectTestDb('fitness-club'));
  afterAll(disconnectTestDb);

  it('încarcă datele, refuză a doua rulare și reîncarcă doar la reset', async () => {
    const counts = await seedDatabase(options);
    expect(await User.countDocuments()).toBe(counts.users);
    expect(await Booking.countDocuments()).toBe(counts.bookings);
    expect(await GymClass.countDocuments()).toBe(72); // 12 șabloane x 6 săptămâni
    expect(await WaitlistEntry.countDocuments()).toBe(2);

    const admin = await User.findOne({ role: 'admin' }).select('+passwordHash');
    expect(await bcrypt.compare('parola-test', admin.passwordHash)).toBe(true);

    await expect(seedDatabase(options)).rejects.toThrow('deja date');
    expect((await User.findOne({ role: 'admin' }))._id).toEqual(admin._id);

    await seedDatabase({ ...options, reset: true });
    expect(await User.countDocuments()).toBe(counts.users);
    expect((await User.findOne({ role: 'admin' }))._id).not.toEqual(admin._id);
  });

  it('dacă încărcarea eșuează, datele vechi rămân neatinse', async () => {
    const ids = async () => (await Membership.find().sort('_id')).map((m) => m.id);
    const before = await ids();
    // Ultima colecție eșuează, după ce toate celelalte au fost deja șterse și rescrise în tranzacție.
    const spy = vi.spyOn(WaitlistEntry, 'insertMany').mockRejectedValue(new Error('eroare simulată'));
    await expect(seedDatabase({ ...options, reset: true })).rejects.toThrow('eroare simulată');
    spy.mockRestore();
    expect(before.length).toBeGreaterThan(0);
    expect(await ids()).toEqual(before);
  });
});
