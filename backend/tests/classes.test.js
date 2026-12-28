import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Booking, GymClass, Lock, Membership, MembershipPlan, User, WaitlistEntry } from '../src/models/index.js';
import { chooseMembership, nextMembershipStart } from '../src/services/membership.rules.js';
import { addMinutes } from '../src/utils/time.js';
import { connectTestDb, disconnectTestDb } from './helpers/db.js';
import { api, createClass, createMember, createPlans, createUser, inHours } from './helpers/fixtures.js';

let trainer, other, admin;
const body = (changes) => ({
  title: 'Pilates', type: 'pilates', room: 'Sala Zen', capacity: 8,
  startsAt: inHours(24).toISOString(), durationMinutes: 60, ...changes,
});
const statuses = (responses) => responses.map((r) => r.status).sort();

beforeAll(async () => {
  await connectTestDb('test-classes');
  await Promise.all([User, GymClass, Booking, Membership, MembershipPlan, WaitlistEntry, Lock].map((m) => m.init()));
});
afterAll(disconnectTestDb);
beforeEach(async () => {
  await Promise.all([User, GymClass, Booking, Membership, MembershipPlan, WaitlistEntry].map((m) => m.deleteMany()));
  [trainer, other, admin] = await Promise.all([createUser('trainer'), createUser('trainer'), createUser('admin')]);
});

describe('Orarul public', () => {
  it('arată antrenorul, sala și locurile libere, fără date personale', async () => {
    const gymClass = await createClass(trainer, { bookedCount: 2 });
    const from = encodeURIComponent(inHours(0).toISOString());
    const res = await api().get(`/classes?from=${from}&to=${encodeURIComponent(inHours(48).toISOString())}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ room: 'Sala Zen', freeSpots: 3, trainer: { name: trainer.name } });
    expect(JSON.stringify(res.body)).not.toContain('@example.com');
    expect((await api().get(`/classes/${gymClass._id}`)).body.data.freeSpots).toBe(3);
  });

  it('refuză date fără fus orar și intervale prea mari', async () => {
    expect((await api().get('/classes?from=2027-01-11T10:00:00')).status).toBe(400);
    expect((await api().get('/classes?from=2027-01-01T00:00:00Z&to=2028-01-01T00:00:00Z')).status).toBe(400);
    expect((await api().get('/classes')).status).toBe(200);
  });
});

describe('Programul antrenorului', () => {
  it('antrenorul publică o clasă pe numele lui, chiar dacă trimite alt antrenor', async () => {
    const res = await api(trainer).post('/trainer/classes', body({ trainer: String(other._id) }));
    expect(res.status).toBe(201);
    expect(res.body.data.trainer).toBe(String(trainer._id));
  });

  it('membrii nu au acces, iar antrenorul nu poate folosi rutele de administrare', async () => {
    expect((await api(await createUser()).post('/trainer/classes', body())).status).toBe(403);
    expect((await api(trainer).post('/admin/classes', body())).status).toBe(403);
  });

  it('validează datele', async () => {
    const res = await api(trainer).post('/trainer/classes', body({ type: 'inot', room: 'Garaj', capacity: 0 }));
    expect(res.status).toBe(400);
    expect(res.body.details.map((d) => d.field)).toEqual(['type', 'room', 'capacity']);
    expect((await api(trainer).post('/trainer/classes', body({ startsAt: inHours(-1).toISOString() }))).status).toBe(400);
  });

  it('refuză sala sau antrenorul ocupat, inclusiv la cereri simultane', async () => {
    const create = (user, changes) => api(user).post('/trainer/classes', body(changes));
    expect(statuses(await Promise.all([create(trainer), create(other)]))).toEqual([201, 409]);
    const { trainer: winner } = await GymClass.findOne();
    const busy = winner.equals(trainer._id) ? trainer : other;
    expect((await create(busy, { room: 'Sala Mare' })).body.message).toContain('Antrenorul');
  });

  it('modifică doar propriile clase', async () => {
    const gymClass = await createClass(trainer);
    const patch = (user) => api(user).patch(`/trainer/classes/${gymClass._id}`, { title: 'Yoga blândă' });
    expect((await patch(other)).status).toBe(403);
    expect((await patch(trainer)).body.data.title).toBe('Yoga blândă');
  });

  it('cu rezervări, nu se schimbă ora și capacitatea nu scade sub numărul lor', async () => {
    const gymClass = await createClass(trainer, { bookedCount: 3 });
    const patch = (changes) => api(trainer).patch(`/trainer/classes/${gymClass._id}`, changes);
    expect((await patch({ startsAt: inHours(30).toISOString() })).status).toBe(409);
    expect((await patch({ capacity: 2 })).status).toBe(409);
    expect((await patch({ capacity: 3 })).body.data.freeSpots).toBe(0);
  });

  it('anularea clasei returnează intrările și golește lista de așteptare', async () => {
    const member = await createMember({ entries: 3 });
    const gymClass = await createClass(trainer, { startsAt: inHours(1) }); // sub 2 ore, dar anulează clubul
    await api(member).post(`/classes/${gymClass._id}/bookings`);
    await WaitlistEntry.create({ user: other._id, gymClass: gymClass._id });
    const res = await api(trainer).delete(`/trainer/classes/${gymClass._id}`);
    expect(res.body.data).toEqual({ cancelledBookings: 1 });
    expect((await Membership.findOne()).entriesLeft).toBe(3);
    expect(await GymClass.findOne()).toMatchObject({ status: 'cancelled', bookedCount: 0 });
    expect(await Booking.findOne()).toMatchObject({ status: 'cancelled', cancelReason: 'class' });
    expect(await WaitlistEntry.countDocuments({ status: 'waiting' })).toBe(0);
    expect((await api(trainer).delete(`/trainer/classes/${gymClass._id}`)).status).toBe(409);
  });
});

describe('Participanții și prezența', () => {
  it('doar antrenorul clasei și administratorul văd lista și notează prezența', async () => {
    const member = await createMember({});
    const gymClass = await createClass(trainer, { startsAt: inHours(0.25) });
    await api(member).post(`/classes/${gymClass._id}/bookings`);

    const list = `/classes/${gymClass._id}/participants`;
    expect((await api(other).get(`/trainer${list}`)).status).toBe(403);
    expect((await api(admin).get(`/admin${list}`)).status).toBe(200);
    const { participants } = (await api(trainer).get(`/trainer${list}`)).body.data;
    expect(participants[0]).toMatchObject({ attendance: 'unmarked', user: { name: member.name } });

    const mark = (user, attendance) => api(user).patch(`/trainer/bookings/${participants[0]._id}/attendance`, { attendance });
    expect((await mark(other, 'present')).status).toBe(403);
    expect((await mark(trainer, 'poate')).status).toBe(400);
    expect((await mark(trainer, 'present')).body.data.attendance).toBe('present');
    expect((await api(member).delete(`/classes/${gymClass._id}/bookings`)).status).toBe(409);
  });

  it('prezența nu se poate nota cu o zi înainte', async () => {
    const gymClass = await createClass(trainer);
    const booking = await Booking.create({ user: other._id, gymClass: gymClass._id, membership: other._id });
    const res = await api(trainer).patch(`/trainer/bookings/${booking._id}/attendance`, { attendance: 'present' });
    expect(res.status).toBe(409);
  });
});

describe('Administrarea', () => {
  it('administratorul creează o clasă pentru un antrenor valid și poate schimba antrenorul', async () => {
    const member = await createUser();
    expect((await api(admin).post('/admin/classes', body())).status).toBe(400);
    expect((await api(admin).post('/admin/classes', body({ trainer: String(member._id) }))).status).toBe(400);
    const created = await api(admin).post('/admin/classes', body({ trainer: String(trainer._id) }));
    expect(created.status).toBe(201);
    const res = await api(admin).patch(`/admin/classes/${created.body.data._id}`, { trainer: String(other._id) });
    expect(res.body.data.trainer).toBe(String(other._id));
  });

  it('dezactivarea unui membru îi eliberează locurile viitoare', async () => {
    const member = await createMember({ entries: 3 });
    const gymClass = await createClass(trainer);
    await api(member).post(`/classes/${gymClass._id}/bookings`);
    expect((await api(admin).patch(`/admin/users/${member._id}`, { active: false })).status).toBe(200);
    expect((await GymClass.findOne()).bookedCount).toBe(0);
    expect((await Booking.findOne()).cancelReason).toBe('account');
  });
});

describe('Abonamentele', () => {
  it('planurile sunt publice, iar abonamentul propriu își arată starea', async () => {
    await createPlans();
    expect((await api().get('/memberships')).body.data.map((p) => p.priceBani)).toEqual([18000, 24000]);
    const { data } = (await api(await createMember({ entries: 0 })).get('/memberships/me')).body;
    expect(data.current).toBeNull();
    expect(data.items[0].state).toBe('no_entries');
  });

  it('administratorul acordă un abonament, cu prețul de pe server; al doilea îl continuă pe primul', async () => {
    await createPlans();
    const member = await createUser();
    const grant = (user, plan = 'monthly') => api(admin).post('/admin/memberships', { user: String(user._id), plan, priceBani: 1 });
    const first = (await grant(member)).body.data;
    expect(first).toMatchObject({ priceBani: 18000, state: 'active' });
    const second = (await grant(member)).body.data;
    expect(second.startsAt).toBe(first.endsAt);
    expect((await grant(trainer)).status).toBe(404);
    expect((await grant(member, 'gratis')).status).toBe(400);
  });

  it('regulile pure aleg abonamentul și data de început', () => {
    const now = new Date('2027-01-10T00:00Z');
    const m = (entriesLeft, days) => ({ startsAt: addMinutes(now, -60), endsAt: addMinutes(now, days * 1440), entriesLeft });
    const [far, near, limited] = [m(null, 20), m(null, 5), m(4, 2)];
    expect(chooseMembership([limited, far, near], now)).toBe(near);
    expect(chooseMembership([m(0, 5)], now)).toBeNull();
    expect(nextMembershipStart([limited], now)).toEqual(now);
    expect(nextMembershipStart([limited, far], now)).toEqual(far.endsAt);
  });
});
