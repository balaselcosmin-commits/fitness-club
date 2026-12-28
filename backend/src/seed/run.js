// Pornit cu `npm run seed` (doar bază goală) sau `npm run seed:reset` (șterge și reîncarcă).
import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '../config/db.js';
import { assertMongoUri, env } from '../config/env.js';
import { seedDatabase } from './seedDatabase.js';

try {
  assertMongoUri(); // pentru încărcare nu este nevoie de celelalte secrete
  await connectDb(env.mongoUri);
  const counts = await seedDatabase({
    nodeEnv: env.nodeEnv,
    password: env.seedPassword,
    reset: process.argv.includes('--reset'),
  });
  console.log(`Date demo încărcate în baza "${mongoose.connection.name}":`);
  console.table(counts);
  console.log('Conturi: admin@, elena@ (antrenor), ana@, mihai@ (12 intrări) ... @example.com');
  console.log('Parola tuturor conturilor demo este SEED_PASSWORD din .env.');
} catch (error) {
  console.error(`Datele demo nu au fost încărcate: ${error.message}`);
  process.exitCode = 1;
} finally {
  await disconnectDb();
}
