// Singurul loc din aplicație în care citim variabilele de mediu.
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

/** Transformă "http://a.ro, http://b.ro/" în ['http://a.ro', 'http://b.ro']. */
export function parseOrigins(value) {
  return value
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || '',
  dnsServers: parseList(process.env.DNS_SERVERS || ''),
  clientUrls: parseOrigins(process.env.CLIENT_URLS || 'http://localhost:5173'),
  // Câte proxy-uri stau între client și server; altfel limitele pe IP ar fi comune tuturor vizitatorilor.
  trustProxy: Number(process.env.TRUST_PROXY || 1),
  jwtSecret: process.env.JWT_SECRET || '',
  seedPassword: process.env.SEED_PASSWORD || '',
  resendApiKey: process.env.RESEND_API_KEY || '',
  mailFrom: process.env.MAIL_FROM || 'Fitness Club <onboarding@resend.dev>',
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
};

/** Transformă "1.1.1.1, 8.8.8.8" în ['1.1.1.1', '8.8.8.8']. */
export function parseList(value) {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/** Oprește pornirea serverului cu un mesaj clar dacă lipsește configurarea. */
export function assertServerEnv() {
  assertMongoUri();
  assertJwtSecret(env.jwtSecret);
  assertStripeTestKey(env.stripeSecretKey);
}

export function assertMongoUri() {
  if (!env.mongoUri) {
    throw new Error('Lipsește MONGODB_URI. Copiați .env.example ca .env și completați valoarea.');
  }
  if (env.mongoUri.includes('UTILIZATOR:PAROLA')) {
    throw new Error('MONGODB_URI conține încă valoarea-exemplu. Puneți adresa reală din MongoDB Atlas.');
  }
}

/** Proiectul folosește doar modul de test: o cheie reală ar încasa bani adevărați. Fără cheie, plata online este oprită. */
export function assertStripeTestKey(key) {
  if (key && !/^(sk|rk)_test_/.test(key)) {
    throw new Error('STRIPE_SECRET_KEY trebuie să fie o cheie de test, care începe cu sk_test_.');
  }
}

/** Cu un secret scurt sau lipsă, oricine ar putea fabrica token-uri de administrator. */
export function assertJwtSecret(secret) {
  if (secret.length < 32) {
    throw new Error('JWT_SECRET lipsește sau este prea scurt (minimum 32 de caractere). Vedeți .env.example.');
  }
}
