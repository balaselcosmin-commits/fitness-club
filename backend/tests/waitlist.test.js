import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Booking, GymClass, Lock, Membership, User, WaitlistEntry } from '../src/models/index.js';
import { addMinutes } from '../src/utils/time.js';
import { connectTestDb, disconnectTestDb } from './helpers/db.js';
import { api, createClass, createMember, createUser } from './helpers/fixtures.js';

let trainer, admin;
const book = (user, gymClass) => api(user).post(`/classes/${gymClass._id}/bookings`);
const cancel = (user, gymClass) => api(user).delete(`/classes/${gymClass._id}/bookings`);
const join = (user, gymClass) => api(user).post(`/classes/${gymClass._id}/waitlist`);
const leave = (user, gymClass) => api(user).delete(`/classes/${gymClass._id}/waitlist`);
const entriesLeft = async (user) => (await Membership.findOne({ user: user._id })).entriesLeft;
const reload = (gymClass) => GymClass.findById(gymClass._id);
const isBooked = async (user, gymClass) =>
  Boolean(await Booking.exists({ user: user._id, gymClass: gymClass._id, status: 'booked' }));

/** O clasă plină, cu `capacity` participanți. */
async function fullClass(capacity = 1, changes = {}) {
  const gymClass = await createClass(trainer, { capacity, ...changes });
  const booked = [];
  for (let i = 0; i < capacity; i += 1) {
    booked.push(await createMember({}));
    await book(booked[i], gymClass);
  }
  return { gymClass, booked };
}

beforeAll(async () => {
  await connectTestDb('test-waitlist');
  await Promise.all([User, GymClass, Booking, Membership, WaitlistEntry, Lock].map((m) => m.init()));
});
afterAll(disconnectTestDb);
beforeEach(async () => {
  await Promise.all([User, GymClass, Booking, Membership, WaitlistEntry].map((m) => m.deleteMany()));
  [trainer, admin] = await Promise.all([createUser('trainer'), createUser('admin')]);
});

describe('Înscrierea pe lista de așteptare', () => {
  it('dă poziția în listă și nu consumă o intrare', async () => {
    const { gymClass } = await fullClass();
    const [first, second] = [await createMember({ entries: 3 }), await createMember({})];
    const res = await join(first, gymClass);
    expect(res.status).toBe(201);
    expect(res.body.data.position).toBe(1);
    expect((await join(second, gymClass)).body.data.position).toBe(2);
    expect(await entriesLeft(first)).toBe(3);
    expect((await reload(gymClass)).waitlistCount).toBe(2);
    expect((await api(second).get('/bookings/me')).body.data.waitlist[0]).toMatchObject({
      position: 2, gymClass: { title: 'Yoga' },
    });
    const { waitlist } = (await api(trainer).get(`/trainer/classes/${gymClass._id}/participants`)).body.data;
    expect(waitlist.map((w) => w.user.name)).toEqual([first.name, second.name]);
  });

  it('este refuzată când nu are sens', async () => {
    const { gymClass, booked } = await fullClass();
    const waiting = await createMember({});
    await join(waiting, gymClass);
    expect((await join(waiting, gymClass)).status).toBe(409); // deja înscris
    expect((await join(booked[0], gymClass)).status).toBe(409); // are deja loc
    expect((await join(await createMember(), gymClass)).status).toBe(403); // fără abonament
    expect((await join(await createMember({ entries: 0 }), gymClass)).status).toBe(409);
    expect((await join(trainer, gymClass)).status).toBe(403);
    expect((await join(null, gymClass)).status).toBe(401);
    const res = await join(waiting, await createClass(trainer, { startsAt: addMinutes(gymClass.startsAt, 120) }));
    expect(res.body.code).toBe('HAS_FREE_SPOTS');
  });

  it('se poate renunța, iar cei din spate avansează', async () => {
    const { gymClass } = await fullClass();
    const [first, second] = [await createMember({}), await createMember({})];
    await join(first, gymClass);
    await join(second, gymClass);
    expect((await leave(first, gymClass)).status).toBe(204);
    expect((await leave(first, gymClass)).status).toBe(404);
    expect((await api(second).get('/bookings/me')).body.data.waitlist[0].position).toBe(1);
    expect((await join(first, gymClass)).body.data.position).toBe(2); // revine la coadă
  });
});

describe('Promovarea automată', () => {
  it('la anulare, primul din listă primește locul și i se consumă o intrare', async () => {
    const { gymClass, booked } = await fullClass();
    const [first, second] = [await createMember({ entries: 3 }), await createMember({ entries: 3 })];
    await join(first, gymClass);
    await join(second, gymClass);
    expect((await cancel(booked[0], gymClass)).status).toBe(200);

    expect(await Booking.findOne({ user: first._id })).toMatchObject({ status: 'booked', fromWaitlist: true, entryCharged: true });
    expect([await entriesLeft(first), await entriesLeft(second)]).toEqual([2, 3]);
    expect(await reload(gymClass)).toMatchObject({ bookedCount: 1, waitlistCount: 1 });
    expect((await WaitlistEntry.findOne({ user: first._id })).status).toBe('promoted');
    expect((await api(second).get('/bookings/me')).body.data.waitlist[0].position).toBe(1);
  });

  it('îi sare pe cei care nu mai sunt eligibili, dar îi păstrează pe listă', async () => {
    const { gymClass, booked } = await fullClass();
    const [noEntries, busy, expired, inactive, eligible] = await Promise.all(
      [{ entries: 1 }, {}, {}, {}, {}].map((membership) => createMember(membership)),
    );
    for (const member of [noEntries, busy, expired, inactive, eligible]) {
      expect((await join(member, gymClass)).status).toBe(201);
    }
    // Situația lor se schimbă după înscriere
    await Membership.updateOne({ user: noEntries._id }, { entriesLeft: 0 });
    await book(busy, await createClass(trainer, { startsAt: addMinutes(gymClass.startsAt, 30) }));
    await Membership.updateOne({ user: expired._id }, { endsAt: addMinutes(gymClass.startsAt, -60) });
    await User.updateOne({ _id: inactive._id }, { active: false });

    await cancel(booked[0], gymClass);
    expect(await isBooked(eligible, gymClass)).toBe(true);
    expect(await reload(gymClass)).toMatchObject({ bookedCount: 1, waitlistCount: 4 });
  });

  it('fără nimeni eligibil, locul rămâne liber și poate fi rezervat direct', async () => {
    const { gymClass, booked } = await fullClass();
    const member = await createMember({ entries: 1 });
    await join(member, gymClass);
    await Membership.updateOne({ user: member._id }, { entriesLeft: 0 });
    await cancel(booked[0], gymClass);
    expect((await reload(gymClass)).freeSpots).toBe(1);

    // Și-a reînnoit abonamentul: rezervă direct și dispare de pe listă
    await Membership.updateOne({ user: member._id }, { entriesLeft: 5 });
    expect((await book(member, gymClass)).status).toBe(201);
    expect(await reload(gymClass)).toMatchObject({ bookedCount: 1, waitlistCount: 0 });
  });

  it('mărirea capacității promovează atâția membri câte locuri apar', async () => {
    const { gymClass } = await fullClass();
    const members = await Promise.all([1, 2, 3].map(() => createMember({})));
    for (const member of members) await join(member, gymClass);
    const res = await api(trainer).patch(`/trainer/classes/${gymClass._id}`, { capacity: 3 });
    expect(res.body.data).toMatchObject({ bookedCount: 3, waitlistCount: 1, freeSpots: 0 });
    expect(await isBooked(members[2], gymClass)).toBe(false);
  });

  it('dezactivarea unui cont îi dă locul următorului și îl scoate de pe celelalte liste', async () => {
    const { gymClass, booked } = await fullClass();
    const other = await fullClass(1, { startsAt: addMinutes(gymClass.startsAt, 120) });
    const waiting = await createMember({});
    await join(waiting, gymClass);
    await join(booked[0], other.gymClass);
    expect((await api(admin).patch(`/admin/users/${booked[0]._id}`, { active: false })).status).toBe(200);
    expect(await isBooked(waiting, gymClass)).toBe(true);
    expect((await reload(other.gymClass)).waitlistCount).toBe(0);
  });

  it('anularea clasei golește lista și nu promovează pe nimeni', async () => {
    const { gymClass } = await fullClass();
    const waiting = await createMember({ entries: 3 });
    await join(waiting, gymClass);
    await api(trainer).delete(`/trainer/classes/${gymClass._id}`);
    expect(await reload(gymClass)).toMatchObject({ status: 'cancelled', bookedCount: 0, waitlistCount: 0 });
    expect(await isBooked(waiting, gymClass)).toBe(false);
    expect(await entriesLeft(waiting)).toBe(3);
  });
});

describe('Cereri simultane pe lista de așteptare', () => {
  it('două anulări simultane promovează doi membri diferiți', async () => {
    const { gymClass, booked } = await fullClass(2);
    const members = await Promise.all([1, 2, 3].map(() => createMember({ entries: 3 })));
    for (const member of members) await join(member, gymClass);
    const responses = await Promise.all(booked.map((member) => cancel(member, gymClass)));
    expect(responses.map((r) => r.status)).toEqual([200, 200]);
    expect(await Promise.all(members.map((m) => isBooked(m, gymClass)))).toEqual([true, true, false]);
    expect(await Promise.all(members.map(entriesLeft))).toEqual([2, 2, 3]);
    expect(await reload(gymClass)).toMatchObject({ bookedCount: 2, waitlistCount: 1 });
  });

  it('un membru promovat simultan la două clase suprapuse primește doar una', async () => {
    const a = await fullClass();
    const b = await fullClass(1, { startsAt: addMinutes(a.gymClass.startsAt, 30) });
    const member = await createMember({ entries: 3 });
    await join(member, a.gymClass);
    await join(member, b.gymClass);
    await Promise.all([cancel(a.booked[0], a.gymClass), cancel(b.booked[0], b.gymClass)]);
    expect(await Booking.countDocuments({ user: member._id, status: 'booked' })).toBe(1);
    expect(await entriesLeft(member)).toBe(2);
  });

  it('înscriere și anulare în același moment: nimeni nu așteaptă la o clasă cu loc liber', async () => {
    for (let round = 0; round < 5; round += 1) {
      const { gymClass, booked } = await fullClass();
      const member = await createMember({});
      const [joined] = await Promise.all([join(member, gymClass), cancel(booked[0], gymClass)]);
      const after = await reload(gymClass);
      expect(after.waitlistCount).toBe(0);
      // Fie s-a înscris înainte de anulare și a fost promovat, fie a aflat că există loc liber.
      expect(after.bookedCount).toBe(joined.status === 201 ? 1 : 0);
      if (joined.status !== 201) expect(joined.body.code).toBe('HAS_FREE_SPOTS');
    }
  });
});
