// Mementouri prin e-mail cu o oră înainte de clasa rezervată.
import { DateTime } from 'luxon';
import { REMINDER_MINUTES, TIME_ZONE } from '../config/constants.js';
import { Booking, GymClass } from '../models/index.js';
import { addMinutes } from '../utils/time.js';
import { sendMail } from './mail.service.js';

/** Trimite mementourile care lipsesc și întoarce numărul lor. Poate fi apelată oricât de des. */
export async function sendDueReminders({ now = new Date(), send = sendMail } = {}) {
  const classes = await GymClass.find({
    status: 'scheduled',
    startsAt: { $gt: now, $lte: addMinutes(now, REMINDER_MINUTES) },
  });
  let sent = 0;
  for (const gymClass of classes) {
    const due = { gymClass: gymClass._id, status: 'booked', reminderSentAt: null };
    for (const { _id } of await Booking.find(due).select('_id')) {
      // Marcăm înainte de trimitere: două servere pornite simultan nu trimit același mesaj de două ori.
      const booking = await Booking.findOneAndUpdate({ ...due, _id }, { reminderSentAt: now }).populate('user');
      if (!booking) continue; // anulată sau preluată între timp
      try {
        await send(buildReminder(booking.user, gymClass));
        sent += 1;
      } catch (error) {
        console.error('Memento netrimis:', error.message);
        await Booking.updateOne({ _id }, { reminderSentAt: null }); // încercăm din nou la următoarea verificare
      }
    }
  }
  return sent;
}

function buildReminder(user, gymClass) {
  const time = DateTime.fromJSDate(gymClass.startsAt, { zone: TIME_ZONE }).toFormat('HH:mm');
  return {
    to: user.email,
    subject: `Astăzi la ${time}: ${gymClass.title}`,
    text: `Bună, ${user.name}! Vă așteptăm la ${gymClass.title}, la ora ${time}, în ${gymClass.room}.`,
  };
}

/** Verifică în fiecare minut. O verificare lentă nu se suprapune cu următoarea. */
export function startReminders() {
  let running = false;
  return setInterval(async () => {
    if (running) return;
    running = true;
    await sendDueReminders().catch((error) => console.error('Mementouri:', error.message));
    running = false;
  }, 60_000).unref();
}
