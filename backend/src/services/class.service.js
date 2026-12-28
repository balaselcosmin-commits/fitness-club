import { ATTENDANCE_OPENS_MINUTES } from '../config/constants.js';
import { Booking, GymClass, Lock, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { addHours, addMinutes, startOfLocalWeek } from '../utils/time.js';
import { inTransaction } from '../utils/transaction.js';
import { releaseClassBookings } from './booking.service.js';
import { closeClassWaitlist, listClassWaitlist, promoteFromWaitlist } from './waitlist.service.js';

const MAX_RANGE_DAYS = 42;
const TRAINER_PUBLIC_FIELDS = 'name bio'; // orarul este public, deci fără e-mail sau telefon

/** Clasele dintr-un interval; implicit, săptămâna curentă. */
export async function listClasses({ from, to, type, trainer }, now = new Date()) {
  const start = from ?? startOfLocalWeek(now).toJSDate();
  const end = to ?? startOfLocalWeek(start).plus({ weeks: 1 }).toJSDate();
  if (end <= start || end > addHours(start, MAX_RANGE_DAYS * 24)) {
    throw new AppError(400, `Intervalul trebuie să aibă între 1 și ${MAX_RANGE_DAYS} de zile.`);
  }
  const filter = { startsAt: { $gte: start, $lt: end } };
  if (type) filter.type = type;
  if (trainer) filter.trainer = trainer;
  return GymClass.find(filter).sort({ startsAt: 1, _id: 1 }).populate('trainer', TRAINER_PUBLIC_FIELDS);
}

export async function getClass(id) {
  const gymClass = await GymClass.findById(id).populate('trainer', TRAINER_PUBLIC_FIELDS);
  if (!gymClass) throw new AppError(404, 'Clasa nu există.');
  return gymClass;
}

/** Modificările de orar se fac pe rând, altfel două clase ar putea ocupa simultan aceeași sală. */
export async function changeSchedule(work) {
  // Documentul trebuie să existe dinainte; dacă îl creează o altă cerere în același moment, este în regulă.
  await Lock.updateOne({ _id: 'schedule' }, { $setOnInsert: { version: 0 } }, { upsert: true }).catch((error) => {
    if (error.code !== 11000) throw error;
  });
  return inTransaction(async (session) => {
    await Lock.updateOne({ _id: 'schedule' }, { $inc: { version: 1 } }, { session });
    return work(session);
  });
}

export async function assertTrainer(trainerId, session = null) {
  const trainer = await User.exists({ _id: trainerId, role: 'trainer', active: true }).session(session);
  if (!trainer) throw new AppError(400, 'Antrenorul ales nu există sau nu este activ.');
}

async function assertSlotFree(gymClass, session) {
  const conflict = await GymClass.findOne({
    _id: { $ne: gymClass._id },
    status: 'scheduled',
    startsAt: { $lt: gymClass.endsAt },
    endsAt: { $gt: gymClass.startsAt },
    $or: [{ room: gymClass.room }, { trainer: gymClass.trainer }],
  }).session(session);
  if (!conflict) return;
  const what = conflict.room === gymClass.room ? 'Sala este ocupată' : 'Antrenorul are altă clasă';
  throw new AppError(409, `${what} în acest interval (${conflict.title}).`);
}

/** Antrenorul lucrează doar cu clasele lui; administratorul, cu toate. */
function assertCanManage(actor, gymClass) {
  if (actor.role !== 'admin' && !gymClass.trainer.equals(actor._id)) {
    throw new AppError(403, 'Puteți gestiona doar propriile clase.');
  }
}

async function findManagedClass(actor, classId, session = null) {
  const gymClass = await GymClass.findById(classId).session(session);
  if (!gymClass) throw new AppError(404, 'Clasa nu există.');
  assertCanManage(actor, gymClass);
  return gymClass;
}

function assertUpcoming(gymClass, now) {
  if (gymClass.status !== 'scheduled') throw new AppError(409, 'Clasa este deja anulată.');
  if (gymClass.startsAt <= now) throw new AppError(409, 'Clasa a început deja.');
}

export function createClass(actor, { durationMinutes, trainer, ...fields }, now = new Date()) {
  const trainerId = actor.role === 'admin' ? trainer : actor._id;
  if (!trainerId) throw new AppError(400, 'Alegeți antrenorul clasei.');
  if (fields.startsAt <= now) throw new AppError(400, 'Clasa trebuie să înceapă în viitor.');

  return changeSchedule(async (session) => {
    const gymClass = new GymClass({
      ...fields,
      trainer: trainerId,
      endsAt: addMinutes(fields.startsAt, durationMinutes),
    });
    await assertTrainer(trainerId, session);
    await assertSlotFree(gymClass, session);
    return gymClass.save({ session });
  });
}

export function updateClass(actor, classId, { durationMinutes, trainer, ...fields }, now = new Date()) {
  return changeSchedule(async (session) => {
    const gymClass = await findManagedClass(actor, classId, session);
    assertUpcoming(gymClass, now);

    const startsAt = fields.startsAt ?? gymClass.startsAt;
    const duration = durationMinutes ?? (gymClass.endsAt - gymClass.startsAt) / 60_000;
    const endsAt = addMinutes(startsAt, duration);
    const timeChanged = +startsAt !== +gymClass.startsAt || +endsAt !== +gymClass.endsAt;

    if (startsAt <= now) throw new AppError(400, 'Clasa trebuie să înceapă în viitor.');
    // Noua oră s-ar putea suprapune cu alte rezervări ale membrilor sau ieși din abonamentul lor.
    if (timeChanged && gymClass.bookedCount > 0) {
      throw new AppError(409, 'Clasa are rezervări, deci ora nu mai poate fi schimbată. Anulați clasa și creați alta.');
    }
    if (fields.capacity < gymClass.bookedCount) {
      throw new AppError(409, `Există deja ${gymClass.bookedCount} rezervări, deci capacitatea nu poate fi mai mică.`);
    }

    gymClass.set({ ...fields, startsAt, endsAt });
    if (actor.role === 'admin' && trainer) gymClass.trainer = trainer;
    await assertTrainer(gymClass.trainer, session);
    await assertSlotFree(gymClass, session);
    await gymClass.save({ session });
    // O capacitate mai mare înseamnă locuri noi pentru cei care așteaptă.
    await promoteFromWaitlist(classId, now, session);
    return GymClass.findById(classId).session(session);
  });
}

/** Anulează clasa, rezervările ei și lista de așteptare. */
export function cancelClass(actor, classId, now = new Date()) {
  return inTransaction(async (session) => {
    const gymClass = await findManagedClass(actor, classId, session);
    assertUpcoming(gymClass, now);
    await gymClass.set({ status: 'cancelled' }).save({ session });
    const cancelledBookings = await releaseClassBookings(classId, now, session);
    await closeClassWaitlist(classId, session);
    return { cancelledBookings };
  });
}

export async function getParticipants(actor, classId) {
  const gymClass = await findManagedClass(actor, classId);
  const participants = await Booking.find({ gymClass: classId, status: 'booked' })
    .select('user attendance createdAt')
    .populate('user', 'name email phone');
  participants.sort((a, b) => a.user.name.localeCompare(b.user.name, 'ro'));
  return { gymClass, participants, waitlist: await listClassWaitlist(classId) };
}

export async function setAttendance(actor, bookingId, attendance, now = new Date()) {
  const booking = await Booking.findOne({ _id: bookingId, status: 'booked' });
  if (!booking) throw new AppError(404, 'Rezervarea nu există sau a fost anulată.');
  const gymClass = await findManagedClass(actor, booking.gymClass);
  if (now < addMinutes(gymClass.startsAt, -ATTENDANCE_OPENS_MINUTES)) {
    throw new AppError(409, `Prezența se poate nota cu cel mult ${ATTENDANCE_OPENS_MINUTES} de minute înainte de clasă.`);
  }
  // Condiția pe status acoperă anularea făcută de membru chiar în acest moment.
  const updated = await Booking.findOneAndUpdate(
    { _id: bookingId, status: 'booked' },
    { attendance },
    { returnDocument: 'after' },
  );
  if (!updated) throw new AppError(409, 'Rezervarea tocmai a fost anulată.');
  return updated;
}
