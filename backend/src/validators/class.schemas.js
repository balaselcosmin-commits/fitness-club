import { z } from 'zod';
import { CLASS_TYPES, ROOMS } from '../config/constants.js';

const objectId = z.string().regex(/^[0-9a-f]{24}$/i, 'Identificator invalid.');
const type = z.enum(CLASS_TYPES, `Tipul trebuie să fie unul dintre: ${CLASS_TYPES.join(', ')}.`);
// Cere fusul orar în text (Z sau +02:00), ca ora să nu poată fi interpretată greșit.
const instant = z.iso
  .datetime({ offset: true, error: 'Data trebuie să fie în format ISO, cu fus orar (ex. 2027-01-11T16:00:00Z).' })
  .transform((value) => new Date(value));

export const listClassesQuery = z.object({
  from: instant.optional(),
  to: instant.optional(),
  type: type.optional(),
  trainer: objectId.optional(),
});

export const createClassSchema = z.object({
  title: z.string('Titlul este obligatoriu.').trim().min(2, 'Titlul este prea scurt.').max(80, 'Titlul este prea lung.'),
  type,
  description: z.string().trim().max(500, 'Descrierea poate avea cel mult 500 de caractere.').optional(),
  room: z.enum(ROOMS, `Sala trebuie să fie una dintre: ${ROOMS.join(', ')}.`),
  capacity: z.int('Capacitatea trebuie să fie un număr întreg.').min(1, 'Minimum 1 loc.').max(200, 'Maximum 200 de locuri.'),
  startsAt: instant,
  durationMinutes: z.int('Durata trebuie să fie în minute.').min(15, 'Minimum 15 minute.').max(240, 'Maximum 240 de minute.'),
  trainer: objectId.optional(), // folosit doar când clasa este gestionată de administrator
});

export const updateClassSchema = createClassSchema
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Trimiteți cel puțin un câmp de modificat.');

export const checkinSchema = z.object({
  token: z.string('Codul QR lipsește.').trim().min(1, 'Codul QR lipsește.').max(1000, 'Codul QR nu este valid.'),
});

export const attendanceSchema = z.object({
  attendance: z.enum(['present', 'absent', 'unmarked'], 'Prezența trebuie să fie present, absent sau unmarked.'),
});
