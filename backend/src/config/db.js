import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

/** Deschide conexiunea la MongoDB. Aruncă o eroare dacă nu reușește în 10 secunde. */
export async function connectDb(uri) {
  // Adresele mongodb+srv:// au nevoie de o căutare DNS de tip SRV, pe care unele rețele o refuză
  // (eroarea "querySrv ECONNREFUSED"). În acest caz folosim serverele DNS din .env.
  if (env.dnsServers.length > 0) dns.setServers(env.dnsServers);

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
}

export async function disconnectDb() {
  await mongoose.disconnect();
}

/** readyState === 1 înseamnă „conectat”. */
export function isDbConnected() {
  return mongoose.connection.readyState === 1;
}
