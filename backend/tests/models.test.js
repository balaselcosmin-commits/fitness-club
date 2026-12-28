import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  Booking, ClassTemplate, GymClass, Membership, MembershipPlan, User, WaitlistEntry,
} from '../src/models/index.js';
import { connectTestDb, disconnectTestDb } from './helpers/db.js';

const id = () => new mongoose.Types.ObjectId();
const user = (changes) => ({ name: 'Ana Pop', email: 'ana@example.com', passwordHash: 'hash-secret', ...changes });
const gymClass = (changes) => ({
  title: 'Yoga', type: 'yoga', trainer: id(), room: 'Sala Zen', capacity: 10,
  startsAt: new Date('2027-01-11T16:00Z'), endsAt: new Date('2027-01-11T17:00Z'), ...changes,
});
const membership = (changes) => ({
  user: id(), plan: id(), planName: '12 intrări', priceBani: 24000, entriesTotal: 12, entriesLeft: 12,
  startsAt: new Date('2026-01-01'), endsAt: new Date('2026-04-01'), ...changes,
});
const duplicate = { code: 11000 };

beforeAll(async () => {
  await connectTestDb('test-models');
  await Promise.all([User, MembershipPlan, GymClass, Booking, WaitlistEntry].map((m) => m.init()));
});
afterAll(disconnectTestDb);

describe('User', () => {
  it('are implicit rolul member, iar e-mailul este unic indiferent de majuscule', async () => {
    const created = await User.create(user());
    expect(created.role).toBe('member');
    await expect(User.create(user({ email: ' ANA@example.com ' }))).rejects.toMatchObject(duplicate);
  });

  it('nu expune hash-ul parolei', async () => {
    const created = await User.create(user({ email: 'secret@example.com' }));
    expect(JSON.stringify(created)).not.toContain('hash-secret');
    expect((await User.findById(created._id)).passwordHash).toBeUndefined();
    expect((await User.findById(created._id).select('+passwordHash')).passwordHash).toBe('hash-secret');
  });

  it('respinge un rol sau un e-mail invalid', async () => {
    await expect(new User(user({ role: 'sef' })).validate()).rejects.toThrow();
    await expect(new User(user({ email: 'ana' })).validate()).rejects.toThrow('nu este validă');
  });
});

describe('MembershipPlan și Membership', () => {
  it('prețul trebuie să fie un număr întreg de bani', async () => {
    const plan = new MembershipPlan({ code: 'monthly', name: 'Lunar', priceBani: 180.5, durationDays: 30 });
    await expect(plan.validate()).rejects.toThrow('număr întreg');
  });

  it('respinge perioade inversate și intrări inconsistente', async () => {
    await expect(new Membership(membership({ endsAt: new Date('2025-01-01') })).validate()).rejects.toThrow('se termine');
    await expect(new Membership(membership({ entriesLeft: 13 })).validate()).rejects.toThrow('nu corespund');
    await expect(new Membership(membership({ entriesLeft: null })).validate()).rejects.toThrow('nu corespund');
    await expect(new Membership(membership({ entriesLeft: -1 })).validate()).rejects.toThrow();
  });

  it('include în JSON starea calculată', () => {
    expect(new Membership(membership()).toJSON().state).toBe('expired');
  });
});

describe('GymClass și ClassTemplate', () => {
  it('calculează locurile libere', () => {
    expect(new GymClass(gymClass({ bookedCount: 7 })).toJSON().freeSpots).toBe(3);
  });

  it('respinge capacitatea depășită și ora de final greșită', async () => {
    await expect(new GymClass(gymClass({ bookedCount: 11 })).validate()).rejects.toThrow('Capacitatea');
    await expect(new GymClass(gymClass({ endsAt: new Date('2027-01-11T15:00Z') })).validate()).rejects.toThrow('se termine');
  });

  it('același șablon nu generează de două ori aceeași clasă, dar clasele manuale sunt permise', async () => {
    const template = id();
    await GymClass.create(gymClass({ template }));
    await expect(GymClass.create(gymClass({ template }))).rejects.toMatchObject(duplicate);
    await GymClass.create(gymClass());
    await GymClass.create(gymClass());
  });

  it('șablonul acceptă doar ore HH:mm valide', async () => {
    const template = { ...gymClass(), weekday: 1, durationMinutes: 60 };
    await expect(new ClassTemplate({ ...template, startTime: '18:00' }).validate()).resolves.not.toThrow();
    await expect(new ClassTemplate({ ...template, startTime: '25:00' }).validate()).rejects.toThrow('HH:mm');
  });
});

describe('Booking și WaitlistEntry', () => {
  it('permite o singură rezervare activă, dar și o nouă rezervare după anulare', async () => {
    const data = { user: id(), gymClass: id(), membership: id() };
    const first = await Booking.create(data);
    await expect(Booking.create(data)).rejects.toMatchObject(duplicate);
    await first.set({ status: 'cancelled', cancelledAt: new Date() }).save();
    await expect(Booking.create(data)).resolves.toMatchObject({ status: 'booked' });
  });

  it('un membru așteaptă o singură dată la aceeași clasă', async () => {
    const data = { user: id(), gymClass: id() };
    await WaitlistEntry.create(data);
    await expect(WaitlistEntry.create(data)).rejects.toMatchObject(duplicate);
  });
});
