import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { assertJwtSecret, env } from '../src/config/env.js';
import { GymClass, User } from '../src/models/index.js';
import { hashPassword } from '../src/utils/password.js';
import { signToken } from '../src/utils/token.js';
import { connectTestDb, disconnectTestDb } from './helpers/db.js';

const PASSWORD = 'parola-buna';
let passwordHash;
const users = {};

const bearer = (user) => `Bearer ${signToken(user._id)}`;
const me = (authorization) => request(app).get('/api/auth/me').set('Authorization', authorization);
const login = (body) => request(app).post('/api/auth/login').send(body);
const register = (body) =>
  request(app).post('/api/auth/register').send({ name: 'Ion Pop', email: 'ion@example.com', password: PASSWORD, ...body });
const patchUser = (id, body, as = users.admin) =>
  request(app).patch(`/api/admin/users/${id}`).set('Authorization', bearer(as)).send(body);

beforeAll(async () => {
  await connectTestDb('test-auth');
  await User.init();
  passwordHash = await hashPassword(PASSWORD);
});
afterAll(disconnectTestDb);

beforeEach(async () => {
  await Promise.all([User.deleteMany(), GymClass.deleteMany()]);
  for (const role of ['member', 'trainer', 'admin']) {
    users[role] = await User.create({ name: `Cont ${role}`, email: `${role}@example.com`, passwordHash, role });
  }
});

describe('Înregistrarea', () => {
  it('creează un membru, iar token-ul primit funcționează', async () => {
    const res = await register({ email: ' ION@Example.com ' });
    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ email: 'ion@example.com', role: 'member' });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2b\$/);
    expect((await me(`Bearer ${res.body.data.token}`)).body.data.email).toBe('ion@example.com');
  });

  it('ignoră rolul trimis de client', async () => {
    const res = await register({ role: 'admin', active: false });
    expect(res.body.data.user).toMatchObject({ role: 'member', active: true });
  });

  it('refuză un e-mail existent, chiar și la cereri simultane', async () => {
    const statuses = (await Promise.all([register(), register()])).map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409]);
  });

  it('raportează toate câmpurile invalide', async () => {
    const res = await register({ name: 'I', email: 'ion', password: 'scurta' });
    expect(res.status).toBe(400);
    expect(res.body.details.map((d) => d.field)).toEqual(['name', 'email', 'password']);
    expect((await register({ password: 'ă'.repeat(40) })).status).toBe(400); // 80 de octeți
  });
});

describe('Autentificarea', () => {
  it('acceptă datele corecte', async () => {
    const res = await login({ email: 'Member@example.com', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  it('dă același răspuns la parolă greșită și la e-mail inexistent', async () => {
    const wrong = await login({ email: 'member@example.com', password: 'gresita' });
    const unknown = await login({ email: 'nimeni@example.com', password: PASSWORD });
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('refuză obiecte în loc de text (NoSQL injection)', async () => {
    expect((await login({ email: { $gt: '' }, password: { $gt: '' } })).status).toBe(400);
  });

  it('refuză un cont dezactivat', async () => {
    await users.member.set({ active: false }).save();
    expect((await login({ email: 'member@example.com', password: PASSWORD })).status).toBe(403);
  });
});

describe('Token-ul', () => {
  it('este obligatoriu', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await me('Basic abc')).status).toBe(401);
  });

  it('este refuzat dacă este falsificat, nesemnat sau expirat', async () => {
    const subject = String(users.admin._id);
    const forged = jwt.sign({}, 'alt-secret', { subject });
    const unsigned = jwt.sign({}, '', { subject, algorithm: 'none' });
    const expired = jwt.sign({}, env.jwtSecret, { subject, expiresIn: -1 });
    for (const token of [forged, unsigned, 'abc']) expect((await me(`Bearer ${token}`)).status).toBe(401);
    const res = await me(`Bearer ${expired}`);
    expect(res.status).toBe(401);
    expect(res.body.message).toContain('expirat');
  });

  it('nu mai este valabil după dezactivarea sau ștergerea contului', async () => {
    const token = bearer(users.member);
    await users.member.set({ active: false }).save();
    expect((await me(token)).status).toBe(401);
    await User.deleteOne({ _id: users.member._id });
    expect((await me(token)).status).toBe(401);
  });

  it('serverul nu pornește cu un secret scurt', () => {
    expect(() => assertJwtSecret('scurt')).toThrow('JWT_SECRET');
  });
});

describe('Rutele de administrare', () => {
  const list = (user, query = '') => {
    const req = request(app).get(`/api/admin/users${query}`);
    return user ? req.set('Authorization', bearer(user)) : req;
  };

  it('sunt permise doar administratorului', async () => {
    expect((await list(null)).status).toBe(401);
    expect((await list(users.member)).status).toBe(403);
    expect((await list(users.trainer)).status).toBe(403);
    expect((await list(users.admin)).status).toBe(200);
    expect((await patchUser(users.member._id, { role: 'admin' }, users.member)).status).toBe(403);
  });

  it('listează cu filtre, căutare și paginare', async () => {
    expect((await list(users.admin, '?role=trainer')).body.data).toMatchObject({ total: 1, items: [{ role: 'trainer' }] });
    expect((await list(users.admin, '?search=MEMBER@')).body.data.total).toBe(1);
    expect((await list(users.admin, '?search=.*')).body.data.total).toBe(0); // text, nu expresie regulată
    expect((await list(users.admin, '?limit=2&page=2')).body.data).toMatchObject({ total: 3, pages: 2, page: 2 });
    expect((await list(users.admin, '?page=0')).status).toBe(400);
  });

  it('schimbarea rolului are efect imediat, cu același token', async () => {
    expect((await patchUser(users.member._id, { role: 'admin' })).status).toBe(200);
    expect((await list(users.member)).status).toBe(200);
  });

  it('validează id-ul și corpul cererii', async () => {
    expect((await patchUser('123', { active: false })).status).toBe(400);
    expect((await patchUser(users.member._id, {})).status).toBe(400);
    expect((await patchUser(users.member._id, { role: 'sef' })).status).toBe(400);
    expect((await patchUser('a'.repeat(24), { active: false })).status).toBe(404);
  });

  it('administratorul nu se poate bloca singur', async () => {
    expect((await patchUser(users.admin._id, { active: false })).status).toBe(409);
  });

  it('un antrenor cu clase viitoare nu poate fi dezactivat sau retrogradat', async () => {
    const startsAt = new Date(Date.now() + 3_600_000);
    const gymClass = await GymClass.create({
      title: 'Yoga', type: 'yoga', trainer: users.trainer._id, room: 'Zen', capacity: 5,
      startsAt, endsAt: new Date(startsAt.getTime() + 3_600_000),
    });
    expect((await patchUser(users.trainer._id, { active: false })).status).toBe(409);
    expect((await patchUser(users.trainer._id, { role: 'member' })).status).toBe(409);
    await gymClass.set({ status: 'cancelled' }).save();
    expect((await patchUser(users.trainer._id, { active: false })).body.data.active).toBe(false);
  });
});

// Ultimul test: consumă limita de încercări a adresei IP folosite de teste.
describe('Protecția la ghicirea parolei', () => {
  it('blochează după 10 încercări eșuate', async () => {
    const attempts = Array.from({ length: 11 }, () => login({ email: 'member@example.com', password: 'gresita' }));
    expect((await Promise.all(attempts)).map((res) => res.status)).toContain(429);
    expect((await login({ email: 'member@example.com', password: PASSWORD })).status).toBe(429);
  });
});
