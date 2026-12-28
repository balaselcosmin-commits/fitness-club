import { z } from 'zod';
import { isPasswordLengthValid } from '../utils/password.js';

const email = z
  .string('Adresa de e-mail este obligatorie.')
  .trim()
  .toLowerCase()
  .max(254, 'Adresa de e-mail este prea lungă.')
  .pipe(z.email('Adresa de e-mail nu este validă.'));

// `role` lipsește intenționat: Zod elimină câmpurile necunoscute, deci nimeni nu se poate înregistra ca administrator.
export const registerSchema = z.object({
  name: z
    .string('Numele este obligatoriu.')
    .trim()
    .min(2, 'Numele trebuie să aibă cel puțin 2 caractere.')
    .max(80, 'Numele poate avea cel mult 80 de caractere.'),
  email,
  password: z
    .string('Parola este obligatorie.')
    .refine(isPasswordLengthValid, 'Parola trebuie să aibă între 8 și 72 de caractere.'),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d ]{10,16}$/, 'Numărul de telefon nu este valid.')
    .optional(),
});

export const loginSchema = z.object({
  email,
  password: z.string('Parola este obligatorie.').min(1, 'Parola este obligatorie.').max(200, 'Parola este prea lungă.'),
});
