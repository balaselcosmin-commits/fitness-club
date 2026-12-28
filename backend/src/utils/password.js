import bcrypt from 'bcrypt';
import { env } from '../config/env.js';

// Cât de lent este calculul: 12 îngreunează ghicirea parolelor. Doar testele automate folosesc minimul, ca să fie rapide.
const ROUNDS = env.nodeEnv === 'test' ? 4 : 12;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72; // bcrypt ignoră tot ce trece de 72 de octeți

export function isPasswordLengthValid(password) {
  return password.length >= PASSWORD_MIN_LENGTH && Buffer.byteLength(password) <= PASSWORD_MAX_BYTES;
}

export function hashPassword(password) {
  return bcrypt.hash(password, ROUNDS);
}

// Hash fals, folosit când e-mailul nu există: autentificarea durează la fel de mult,
// deci timpul de răspuns nu dezvăluie ce adrese au cont.
const dummyHash = hashPassword('cont-inexistent');

export async function verifyPassword(password, hash) {
  const matches = await bcrypt.compare(password, hash ?? (await dummyHash));
  return Boolean(hash) && matches;
}
