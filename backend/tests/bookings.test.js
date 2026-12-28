import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Booking, GymClass, Lock, Membership, User } from '../src/models/index.js';
import { bookClass, cancelBooking } from '../src/services/booking.service.js';
import { addHours, addMinutes } from '../src/utils/time.js';
import { connectTestDb, disconnectTestDb } from './helpers/db.js';
import { api, createClass, createMember, createMembership, createUser, inHours } from './helpers/fixtures.js';

let trainer;
const book = (user, gymClass) => api(user).post(`/classes/${gymClass._id}/bookings`);
const cancel = (user, gymClass) => api(user).delete(`/classes/${gymClass._id}/bookings`);
const entriesLeft = async (user) => (await Membership.findOne({ user: user._id })).entriesLeft;
const bookedCount = async (gymClass) => (await GymClass.findById(gymClass._id)).bookedCount;
const statuses = (responses) => responses.map((r) => r.status).sort();

beforeAll(async () => {
  await connectTestDb('test-bookings');
  await Promise.all([User, GymClass, Booking, Membership, Lock].map((m) => m.init()));
});
afterAll(disconnectTestDb);
beforeEach(async () => {
  await Promise.all([User, GymClass, Booking, Membership].map((m) => m.deleteMany()));
  trainer = await createUser('trainer');
});

describe('Rezervarea', () => {
  it('ocupă un loc și consumă o intrare', async () => {
    const member = await createMember({ entries: 3 });
    const gymClass = await createClass(trainer);
    const res = await book(member, gymClass);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ status: 'booked', entryCharged: true });
    expect(await entriesLeft(member)).toBe(2);
    expect(await bookedCount(gymClass)).toBe(1);
  });

  it('cere autentificare și rolul de membru', async () => {
    const gymClass = await createClass(trainer);
    expect((await book(null, gymClass)).status).toBe(401);
    expect((await book(trainer, gymClass)).status).toBe(403);
  });

  it('clasă plină: 409 cu codul CLASS_FULL, fără să consume intrarea', async () => {
    const gymClass = await createClass(trainer, { capacity: 1 });
    await book(await createMember({}), gymClass);
    const late = await createMember({ entries: 3 });
    const res = await book(late, gymClass);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('CLASS_FULL');
    expect(await entriesLeft(late)).toBe(3);
  });

  it('abonamentul se verifică la data clasei: lipsă, expirat până atunci sau neînceput dau 403', async () => {
    const gymClass = await createClass(trainer);
    for (const membership of [undefined, { to: 12 }, { from: 48 }]) {
      const res = await book(await createMember(membership), gymClass);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('NO_MEMBERSHIP');
    }
  });

  it('abonament fără intrări: 409', async () => {
    const res = await book(await createMember({ entries: 0 }), await createClass(trainer));
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('NO_ENTRIES');
  });

  it('folosește abonamentul nelimitat înaintea celui cu intrări', async () => {
    const member = await createMember({ entries: 5, to: 48 });
    await createMembership(member, {});
    expect((await book(member, await createClass(trainer))).body.data.entryCharged).toBe(false);
    expect(await Membership.countDocuments({ user: member._id, entriesLeft: 5 })).toBe(1);
  });

  it('refuză suprapunerile și dublurile, dar acceptă clase consecutive', async () => {
    const member = await createMember({});
    const startsAt = inHours(24);
    const first = await createClass(trainer, { startsAt });
    const overlapping = await createClass(trainer, { startsAt: addMinutes(startsAt, 30) });
    const next = await createClass(trainer, { startsAt: addMinutes(startsAt, 60) });
    expect((await book(member, first)).status).toBe(201);
    expect((await book(member, first)).body.message).toContain('deja o rezervare');
    expect((await book(member, overlapping)).body.message).toContain('se suprapune');
    expect((await book(member, next)).status).toBe(201);
  });

  it('refuză clasele începute, anulate sau inexistente', async () => {
    const member = await createMember({});
    expect((await book(member, await createClass(trainer, { startsAt: inHours(-0.5) }))).status).toBe(409);
    expect((await book(member, await createClass(trainer, { status: 'cancelled' }))).status).toBe(409);
    expect((await book(member, { _id: 'a'.repeat(24) })).status).toBe(404);
    expect((await book(member, { _id: '123' })).status).toBe(400);
  });
});

describe('Cereri simultane', () => {
  it('ultimul loc este dat unui singur membru', async () => {
    const gymClass = await createClass(trainer, { capacity: 1 });
    const members = await Promise.all(Array.from({ length: 6 }, () => createMember({ entries: 3 })));
    const responses = await Promise.all(members.map((m) => book(m, gymClass)));
    expect(statuses(responses)).toEqual([201, 409, 409, 409, 409, 409]);
    expect(await bookedCount(gymClass)).toBe(1);
    expect(await Membership.countDocuments({ entriesLeft: 2 })).toBe(1);
  });

  it('același membru nu obține două clase suprapuse', async () => {
    const member = await createMember({});
    const startsAt = inHours(24);
    const classes = await Promise.all([0, 15, 30].map((m) => createClass(trainer, { startsAt: addMinutes(startsAt, m) })));
    expect(statuses(await Promise.all(classes.map((c) => book(member, c))))).toEqual([201, 409, 409]);
  });

  it('ultima intrare nu se consumă de două ori', async () => {
    const member = await createMember({ entries: 1 });
    const classes = await Promise.all([24, 26, 28].map((h) => createClass(trainer, { startsAt: inHours(h) })));
    expect(statuses(await Promise.all(classes.map((c) => book(member, c))))).toEqual([201, 409, 409]);
    expect(await entriesLeft(member)).toBe(0);
  });

  it('o anulare trimisă de două ori returnează o singură intrare', async () => {
    const member = await createMember({ entries: 3 });
    const gymClass = await createClass(trainer);
    await book(member, gymClass);
    expect(statuses(await Promise.all([cancel(member, gymClass), cancel(member, gymClass)]))).toEqual([200, 404]);
    expect(await entriesLeft(member)).toBe(3);
    expect(await bookedCount(gymClass)).toBe(0);
  });
});

describe('Anularea', () => {
  it.each([
    ['exact 2 ore înainte: gratuită', 0, false, 3],
    ['cu o secundă mai târziu: consumă intrarea', 1000, true, 2],
  ])('%s', async (_, delayMs, late, left) => {
    const member = await createMember({ entries: 3 });
    const gymClass = await createClass(trainer);
    await bookClass(member._id, gymClass._id);
    const now = new Date(addHours(gymClass.startsAt, -2).getTime() + delayMs);
    const booking = await cancelBooking(member._id, gymClass._id, now);
    expect(booking).toMatchObject({ status: 'cancelled', lateCancellation: late, entryCharged: late });
    expect(await entriesLeft(member)).toBe(left);
    expect(await bookedCount(gymClass)).toBe(0); // locul se eliberează în ambele cazuri
  });

  it('pe abonament nelimitat, anularea târzie doar se înregistrează', async () => {
    const member = await createMember({});
    const gymClass = await createClass(trainer, { startsAt: inHours(1) });
    await book(member, gymClass);
    expect((await cancel(member, gymClass)).body.data).toMatchObject({ lateCancellation: true, entryCharged: false });
  });

  it('nu este posibilă după începerea clasei sau fără rezervare', async () => {
    const member = await createMember({});
    const gymClass = await createClass(trainer);
    expect((await cancel(member, gymClass)).status).toBe(404);
    await bookClass(member._id, gymClass._id);
    await expect(cancelBooking(member._id, gymClass._id, gymClass.startsAt)).rejects.toMatchObject({ status: 409 });
  });

  it('după anulare se poate rezerva din nou, iar istoricul rămâne', async () => {
    const member = await createMember({ entries: 3 });
    const gymClass = await createClass(trainer);
    await book(member, gymClass);
    await cancel(member, gymClass);
    expect((await book(member, gymClass)).status).toBe(201);
    const { data } = (await api(member).get('/bookings/me')).body;
    expect([data.upcoming.length, data.history.length]).toEqual([1, 1]);
    expect(new Date(data.upcoming[0].freeCancellationUntil)).toEqual(addHours(gymClass.startsAt, -2));
  });
});
