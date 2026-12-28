// Scrie datele demo în baza de date la care suntem conectați, cu protecții împotriva ștergerii accidentale.
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import {
  Booking, ClassTemplate, GymClass, Membership, MembershipPlan, User, WaitlistEntry,
} from '../models/index.js';
import { buildDemoData } from './demoData.js';

export const SEED_DB_NAME = 'fitness-club';
const MODELS = [User, MembershipPlan, Membership, ClassTemplate, GymClass, Booking, WaitlistEntry];

export function assertSeedAllowed({ nodeEnv, dbName, password }) {
  if (nodeEnv === 'production') throw new Error('Datele demo nu se pot încărca cu NODE_ENV=production.');
  if (dbName !== SEED_DB_NAME) {
    throw new Error(`Datele demo se pot încărca doar în baza "${SEED_DB_NAME}", nu în "${dbName}".`);
  }
  // bcrypt folosește doar primii 72 de octeți ai parolei
  if (!password || password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error('Completați SEED_PASSWORD în .env (între 8 și 72 de caractere).');
  }
}

/** Fără `reset`, refuză să scrie peste date existente. Întoarce numărul de documente din fiecare colecție. */
export async function seedDatabase({ nodeEnv, password, reset = false, now = new Date() }) {
  assertSeedAllowed({ nodeEnv, dbName: mongoose.connection.name, password });

  // Creează colecțiile și indecșii înainte de tranzacție.
  await Promise.all(MODELS.map((model) => model.init()));

  if (!reset) {
    const counts = await Promise.all(MODELS.map((model) => model.countDocuments()));
    if (counts.some((count) => count > 0)) {
      throw new Error('Baza conține deja date. Pentru a le ȘTERGE și reîncărca: npm run seed:reset');
    }
  }

  // Toate conturile demo au aceeași parolă, deci ajunge un singur hash.
  const data = buildDemoData({ now, passwordHash: await bcrypt.hash(password, 12) });
  const documents = [
    [User, data.users],
    [MembershipPlan, data.plans],
    [Membership, data.memberships],
    [ClassTemplate, data.templates],
    [GymClass, data.classes],
    [Booking, data.bookings],
    [WaitlistEntry, data.waitlist],
  ];

  // Tranzacție: dacă ceva eșuează, rămân datele vechi, nu o bază pe jumătate goală.
  await mongoose.connection.transaction(async (session) => {
    for (const [model, docs] of documents) {
      if (reset) await model.deleteMany({}, { session });
      await model.insertMany(docs, { session });
    }
  });

  return Object.fromEntries(documents.map(([model, docs]) => [model.collection.name, docs.length]));
}
