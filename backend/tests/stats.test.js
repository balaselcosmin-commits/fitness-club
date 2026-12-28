import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Booking, GymClass, User } from '../src/models/index.js';
import { getStats } from '../src/services/stats.service.js';
import { connectTestDb, disconnectTestDb } from './helpers/db.js';
import { api, createClass, createUser } from './helpers/fixtures.js';

const NOW = new Date('2027-04-10T10:00Z');
let trainer, ana, dan;

/** O clasă ținută, cu rezervările primite ca [membru, prezență]. */
async function heldClass(startsAt, attendance, changes = {}) {
  const gymClass = await createClass(trainer, { startsAt: new Date(startsAt), bookedCount: attendance.length, ...changes });
  await Booking.create(
    attendance.map(([user, mark]) => ({ user: user._id, gymClass: gymClass._id, membership: user._id, attendance: mark })),
  );
  return gymClass;
}

beforeAll(async () => {
  await connectTestDb('test-stats');
  await Promise.all([User, GymClass, Booking].map((m) => m.init()));
});
afterAll(disconnectTestDb);
beforeEach(async () => {
  await Promise.all([User, GymClass, Booking].map((m) => m.deleteMany()));
  [trainer, ana, dan] = await Promise.all([createUser('trainer'), createUser(), createUser()]);
});

describe('Statisticile de prezență', () => {
  it('calculează ocuparea pe clasă și pe ora României, inclusiv peste schimbarea orei', async () => {
    // Ora 18:00 în România: 16:00 UTC iarna și 15:00 UTC după 28 martie 2027.
    await heldClass('2027-03-24T16:00Z', [[ana, 'present'], [dan, 'present']], { capacity: 2 });
    await heldClass('2027-04-07T15:00Z', [[ana, 'present']], { capacity: 8 });
    await heldClass('2027-04-08T05:00Z', [], { title: 'Pilates', capacity: 10 });
    const stats = await getStats({ days: 30 }, NOW);
    expect(stats).toMatchObject({ classes: 3, bookings: 3, occupancyRate: 3 / 20 });
    expect(stats.byClass).toEqual([
      { key: 'Pilates', classes: 1, booked: 0, capacity: 10, rate: 0 },
      { key: 'Yoga', classes: 2, booked: 3, capacity: 10, rate: 0.3 },
    ]);
    expect(stats.byHour.map((h) => [h.key, h.classes, h.rate])).toEqual([[8, 1, 0], [18, 2, 0.3]]);
  });

  it('nu numără clasele anulate, viitoare sau din afara perioadei', async () => {
    await heldClass('2027-04-09T15:00Z', [[ana, 'present']]);
    await heldClass('2027-04-09T17:00Z', [[ana, 'present']], { status: 'cancelled' });
    await heldClass('2027-04-11T15:00Z', [[ana, 'unmarked']]);
    await heldClass('2027-03-01T15:00Z', [[ana, 'present']]);
    const stats = await getStats({ days: 7 }, NOW);
    expect(stats).toMatchObject({ classes: 1, bookings: 1 });
    expect(stats.topMembers).toMatchObject([{ visits: 1 }]);
  });

  it('ordonează membrii după prezențe, nu după rezervări', async () => {
    await heldClass('2027-04-05T15:00Z', [[ana, 'present'], [dan, 'absent']]);
    const second = await heldClass('2027-04-06T15:00Z', [[ana, 'present'], [dan, 'present']]);
    await heldClass('2027-04-07T15:00Z', [[dan, 'unmarked']]);
    await Booking.create({ user: ana._id, gymClass: second._id, membership: ana._id, status: 'cancelled', attendance: 'unmarked' });
    const stats = await getStats({ days: 30 }, NOW);
    expect(stats.topMembers.map((m) => [m.name, m.visits])).toEqual([[ana.name, 2], [dan.name, 1]]);
    expect(stats.attendanceRate).toBe(3 / 4);
  });

  it('fără clase întoarce liste goale, iar ruta este doar pentru administrator', async () => {
    const admin = await createUser('admin');
    const res = await api(admin).get('/admin/stats');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      classes: 0, bookings: 0, occupancyRate: null, attendanceRate: null, byClass: [], byHour: [], topMembers: [],
    });
    expect((await api(admin).get('/admin/stats?days=0')).status).toBe(400);
    expect((await api(admin).get('/admin/stats?days=abc')).status).toBe(400);
    expect((await api(trainer).get('/admin/stats')).status).toBe(403);
    expect((await api(null).get('/admin/stats')).status).toBe(401);
  });
});
