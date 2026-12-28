import mongoose from 'mongoose';
import { inject } from 'vitest';

/** Conectare la MongoDB-ul temporar. Fiecare fișier de test folosește alt nume de bază, ca să nu se încurce. */
export async function connectTestDb(dbName) {
  await mongoose.connect(inject('mongoUri'), { dbName });
}

export async function disconnectTestDb() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
