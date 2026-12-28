// Trimiterea e-mailurilor prin API-ul HTTP Resend. Găzduirile gratuite blochează adesea porturile SMTP.
import { env } from '../config/env.js';

// example.com este domeniul conturilor demo: mesajele către el s-ar întoarce ca nelivrate.
const isDemoAddress = (address) => address.endsWith('@example.com');

export async function sendMail({ to, subject, text }) {
  if (!env.resendApiKey || isDemoAddress(to)) {
    // În producție nu scriem adresele membrilor în loguri.
    if (env.nodeEnv !== 'production') console.log(`[e-mail simulat] ${to} | ${subject} | ${text}`);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.resendApiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.mailFrom, to: [to], subject, text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend a răspuns cu ${res.status}.`);
}
