import jwt from 'jsonwebtoken';
import { DateTime } from 'luxon';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { Booking, GymClass, Membership, ProgressEntry, User } from '../src/models/index.js';
import { sendDueReminders } from '../src/services/reminder.service.js';
import { signCheckinToken, signToken } from '../src/utils/token.js';
import { connectTestDb, disconnectTestDb } from './helpers/db.js';
import { api, createClass, createMember, createMembership, createUser, inHours } from './helpers/fixtures.js';

const MODELS = [User, GymClass, Booking, Membership, ProgressEntry];
let trainer, member;
const book = (user, gymClass, changes) =>
  Booking.create({ user: user._id, gymClass: gymClass._id, membership: user._id, ...changes });
const attendance = async (booking) => (await Booking.findById(booking._id)).attendance;

beforeAll(async () => {
  await connectTestDb('test-bonus');
  await Promise.all(MODELS.map((m) => m.init()));
});
afterAll(disconnectTestDb);
beforeEach(async () => {
  await Promise.all(MODELS.map((m) => m.deleteMany()));
  [trainer, member] = await Promise.all([createUser('trainer'), createUser()]);
});

describe('Check-in cu cod QR', () => {
  const scan = (token, staff = trainer) => api(staff).post('/trainer/checkin', { token });

  it('notează prezența la clasa care urmează, chiar dacă rezervarea a consumat ultima intrare', async () => {
    await createMembership(member, { entries: 0 });
    const soon = await createClass(trainer, { startsAt: inHours(0.25) });
    const later = await createClass(trainer, { startsAt: inHours(3) });
    const [booking, other] = [await book(member, soon), await book(member, later)];
    const { token } = (await api(member).get('/auth/qr')).body.data;
    const res = await scan(token);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ member: member.name, gymClass: { title: 'Yoga', room: 'Sala Zen' } });
    expect(await attendance(booking)).toBe('present');
    expect(await attendance(other)).toBe('unmarked');
  });

  it('fără clasă rezervată cere un abonament valabil', async () => {
    const active = await createMember({});
    expect((await scan(signCheckinToken(active._id))).body.data.gymClass).toBeNull();
    const refused = await scan(signCheckinToken(member._id));
    expect(refused.status).toBe(403);
    expect(refused.body.code).toBe('NO_MEMBERSHIP');
    await User.updateOne({ _id: active._id }, { active: false });
    expect((await scan(signCheckinToken(active._id))).status).toBe(403);
  });

  it('codul QR nu poate fi folosit pentru autentificare și nici invers', async () => {
    const qr = signCheckinToken(member._id);
    const asLogin = await api(null).get('/auth/me').set('Authorization', `Bearer ${qr}`);
    expect(asLogin.status).toBe(401);
    expect((await scan(signToken(member._id))).status).toBe(400);
    const expired = jwt.sign({}, env.jwtSecret, { subject: String(member._id), audience: 'checkin', expiresIn: -1 });
    expect((await scan(expired)).status).toBe(400);
  });

  it('membrii nu pot scana, iar personalul nu are cod', async () => {
    expect((await scan('x', member)).status).toBe(403);
    expect((await api(trainer).get('/auth/qr')).status).toBe(403);
    expect((await scan('')).status).toBe(400);
  });
});

describe('Progresul personal', () => {
  const today = DateTime.now().setZone('Europe/Bucharest');
  const add = (body, user = member) => api(user).post('/progress', body);

  it('se adaugă, se vede în ordinea datei și se șterge', async () => {
    expect((await add({ date: '2026-12-10', weightKg: 70.26, note: ' ok ' })).status).toBe(201);
    const first = await add({ date: '2026-12-01', workoutMinutes: 45 });
    const list = (await api(member).get('/progress')).body.data;
    expect(list.map((e) => e.date)).toEqual(['2026-12-01', '2026-12-10']);
    expect(list[1]).toMatchObject({ weightKg: 70.3, note: 'ok' });
    expect((await api(member).delete(`/progress/${first.body.data._id}`)).status).toBe(204);
    expect(await ProgressEntry.countDocuments()).toBe(1);
  });

  it('este vizibil doar pentru membrul căruia îi aparține', async () => {
    const { _id } = (await add({ date: '2026-12-10', weightKg: 70 })).body.data;
    const stranger = await createUser();
    expect((await api(stranger).get('/progress')).body.data).toEqual([]);
    expect((await api(stranger).delete(`/progress/${_id}`)).status).toBe(404);
    expect((await api(trainer).get('/progress')).status).toBe(403);
    expect((await api(null).get('/progress')).status).toBe(401);
  });

  it.each([
    ['fără greutate și antrenament', { date: '2026-12-10' }],
    ['dată imposibilă', { date: '2026-02-30', weightKg: 70 }],
    ['dată viitoare', { date: today.plus({ days: 1 }).toISODate(), weightKg: 70 }],
    ['greutate prea mică', { date: '2026-12-10', weightKg: 2 }],
    ['minute cu zecimale', { date: '2026-12-10', workoutMinutes: 30.5 }],
  ])('refuză: %s', async (_name, body) => {
    expect((await add(body)).status).toBe(400);
  });
});

describe('Mementourile prin e-mail', () => {
  it('pleacă o singură dată, doar pentru clasele din următoarea oră', async () => {
    const soon = await createClass(trainer, { startsAt: new Date('2027-01-11T16:00Z') });
    const later = await createClass(trainer, { startsAt: new Date('2027-01-11T18:00Z') });
    const cancelledClass = await createClass(trainer, { startsAt: new Date('2027-01-11T16:00Z'), status: 'cancelled' });
    await book(member, soon);
    await book(member, later);
    await book(member, cancelledClass);
    await book(await createUser(), soon, { status: 'cancelled' });
    const send = vi.fn(async () => {});
    const now = new Date('2027-01-11T15:10Z');
    // Două servere care verifică simultan nu trimit mesajul de două ori.
    const sent = await Promise.all([sendDueReminders({ now, send }), sendDueReminders({ now, send })]);
    expect(sent[0] + sent[1]).toBe(1);
    expect(await sendDueReminders({ now, send })).toBe(0);
    expect(send).toHaveBeenCalledExactlyOnceWith({
      to: member.email,
      subject: 'Astăzi la 18:00: Yoga',
      text: expect.stringContaining('la ora 18:00, în Sala Zen'),
    });
  });

  it('dacă trimiterea eșuează, încearcă din nou', async () => {
    await book(member, await createClass(trainer, { startsAt: inHours(0.5) }));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await sendDueReminders({ send: vi.fn().mockRejectedValue(new Error('rețea')) })).toBe(0);
    log.mockRestore();
    expect(await sendDueReminders({ send: vi.fn(async () => {}) })).toBe(1);
  });
});
