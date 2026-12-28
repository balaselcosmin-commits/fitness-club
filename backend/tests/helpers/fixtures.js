// Date minime pentru testele API-ului.
import request from 'supertest';
import app from '../../src/app.js';
import { GymClass, Membership, MembershipPlan, User } from '../../src/models/index.js';
import { addHours, addMinutes } from '../../src/utils/time.js';
import { signToken } from '../../src/utils/token.js';

let counter = 0;

export const inHours = (hours) => addHours(new Date(), hours);

export function createUser(role = 'member') {
  counter += 1;
  return User.create({ name: `Cont ${counter}`, email: `cont${counter}@example.com`, passwordHash: 'x', role });
}

export function createClass(trainer, { startsAt = inHours(24), minutes = 60, ...changes } = {}) {
  return GymClass.create({
    title: 'Yoga', type: 'yoga', room: 'Sala Zen', capacity: 5,
    trainer: trainer._id, startsAt, endsAt: addMinutes(startsAt, minutes), ...changes,
  });
}

/** entries: null = nelimitat */
export function createMembership(user, { entries = null, from = -24, to = 24 * 20 } = {}) {
  return Membership.create({
    user: user._id, plan: user._id, planName: 'Test', priceBani: 100,
    startsAt: inHours(from), endsAt: inHours(to), entriesTotal: entries === null ? null : 12, entriesLeft: entries,
  });
}

export async function createMember(membership) {
  const user = await createUser();
  if (membership) await createMembership(user, membership);
  return user;
}

export function createPlans() {
  return MembershipPlan.create([
    { code: 'monthly', name: 'Lunar', priceBani: 18000, durationDays: 30 },
    { code: 'entries12', name: '12 intrări', priceBani: 24000, durationDays: 90, entries: 12 },
  ]);
}

/** Cerere autentificată: api(user).post('/classes/...', corp) */
export function api(user) {
  const send = (method) => (path, body) => {
    const req = request(app)[method](`/api${path}`);
    if (user) req.set('Authorization', `Bearer ${signToken(user._id)}`);
    return body === undefined ? req : req.send(body);
  };
  return { get: send('get'), post: send('post'), patch: send('patch'), delete: send('delete') };
}
