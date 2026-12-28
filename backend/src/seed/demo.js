// `npm run demo`: pornește API-ul cu un MongoDB temporar și date demo, fără .env și fără Atlas.
// Datele revin la forma inițială la fiecare pornire. Doar pentru dezvoltare și pentru testele Playwright.
import { randomBytes } from 'node:crypto';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

if (process.env.NODE_ENV === 'production') {
  console.error('Modul demo nu se folosește în producție.');
  process.exit(1);
}

console.log('Pornesc baza demo. Prima rulare descarcă MongoDB și poate dura câteva minute...');
const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });

// Valorile de aici au prioritate față de .env, deci modul demo nu poate atinge baza din Atlas.
Object.assign(process.env, {
  NODE_ENV: 'development',
  PORT: '5000',
  MONGODB_URI: replSet.getUri('fitness-club'),
  DNS_SERVERS: '',
  CLIENT_URLS: 'http://localhost:5173',
  JWT_SECRET: randomBytes(48).toString('hex'),
  SEED_PASSWORD: 'Parola123!', // aceeași ca în frontend/src/components/DemoAccounts.jsx
});

// Importate abia acum, pentru că env.js citește variabilele de mediu la încărcare.
const { connectDb, disconnectDb } = await import('../config/db.js');
const { seedDatabase } = await import('./seedDatabase.js');

await connectDb(process.env.MONGODB_URI);
await seedDatabase({ nodeEnv: 'development', password: process.env.SEED_PASSWORD });
await disconnectDb();
console.log('Conturi demo: ana@, mihai@, elena@ (antrenor), admin@ ... @example.com. Parola: Parola123!');

// Cu o cheie de test în backend/.env, modul demo folosește pagina Stripe adevărată.
const { env } = await import('../config/env.js');
if (env.stripeSecretKey) {
  console.log('Plata online folosește Stripe, în modul de test.');
} else {
  const { setStripeClient } = await import('../services/payment.service.js');
  const { createDemoStripe } = await import('./demoStripe.js');
  setStripeClient(createDemoStripe());
  console.log('Plata online este simulată: lipsește STRIPE_SECRET_KEY din backend/.env.');
}

await import('../server.js');
