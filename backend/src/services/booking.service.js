import { Booking, GymClass } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { inTransaction } from '../utils/transaction.js';
import { freeCancellationUntil, isLateCancellation } from './booking.rules.js';
import {
  assertNoOverlap, findOpenClass, findPayingMembership, lockMember, releaseBooking, reserveSeat,
} from './booking.steps.js';
import { closeWaitlistEntry, getUserWaitlist, promoteFromWaitlist } from './waitlist.service.js';

export function bookClass(userId, classId, now = new Date()) {
  return inTransaction(async (session) => {
    await lockMember(userId, session);
    const gymClass = await findOpenClass(classId, now, session);
    await assertNoOverlap(userId, gymClass, session);
    const membership = await findPayingMembership(userId, gymClass, session);
    const booking = await reserveSeat({ userId, classId, membership, session });
    // Dacă aștepta la această clasă și a rezervat direct, nu mai are ce aștepta.
    await closeWaitlistEntry(userId, classId, 'promoted', now, session);
    return booking;
  });
}

export function cancelBooking(userId, classId, now = new Date()) {
  return inTransaction(async (session) => {
    await lockMember(userId, session);

    const booking = await Booking.findOne({ user: userId, gymClass: classId, status: 'booked' }).session(session);
    if (!booking) throw new AppError(404, 'Nu aveți o rezervare activă la această clasă.');
    const gymClass = await GymClass.findById(classId).session(session);
    if (gymClass.startsAt <= now) throw new AppError(409, 'Clasa a început deja și nu mai poate fi anulată.');
    if (booking.attendance === 'present') throw new AppError(409, 'Prezența a fost deja înregistrată.');

    const late = isLateCancellation(gymClass, now);
    const cancelled = await releaseBooking(booking, { returnEntry: !late, late, reason: 'member', now, session });
    await promoteFromWaitlist(classId, now, session);
    return cancelled;
  });
}

/** Clubul anulează clasa: intrările se returnează indiferent de oră. */
export async function releaseClassBookings(classId, now, session) {
  const bookings = await Booking.find({ gymClass: classId, status: 'booked' }).session(session);
  // Pe rând: o tranzacție MongoDB nu permite operații în paralel.
  for (const booking of bookings) {
    await releaseBooking(booking, { returnEntry: true, reason: 'class', now, session });
  }
  return bookings.length;
}

/** Contul nu mai este de membru activ: locurile viitoare devin libere pentru ceilalți. */
export async function releaseFutureBookings(userId, now, session) {
  const bookings = await Booking.find({ user: userId, status: 'booked' }).session(session);
  const future = await GymClass.find({ _id: { $in: bookings.map((b) => b.gymClass) }, startsAt: { $gt: now } })
    .select('_id')
    .session(session);
  const futureIds = new Set(future.map((c) => c.id));
  for (const booking of bookings.filter((b) => futureIds.has(String(b.gymClass)))) {
    await releaseBooking(booking, { returnEntry: true, reason: 'account', now, session });
    await promoteFromWaitlist(booking.gymClass, now, session);
  }
}

/** Rezervările membrului: cele care urmează, istoricul și listele de așteptare. */
export async function getUserBookings(userId, now = new Date()) {
  const bookings = await Booking.find({ user: userId })
    .populate({ path: 'gymClass', populate: { path: 'trainer', select: 'name' } })
    .populate('membership', 'planName');

  const items = bookings
    .map((b) => ({ ...b.toJSON(), freeCancellationUntil: freeCancellationUntil(b.gymClass) }))
    .sort((a, b) => a.gymClass.startsAt - b.gymClass.startsAt);
  const isUpcoming = (b) => b.status === 'booked' && b.gymClass.endsAt > now;
  return {
    upcoming: items.filter(isUpcoming),
    history: items.filter((b) => !isUpcoming(b)).reverse(),
    waitlist: await getUserWaitlist(userId, now),
  };
}
