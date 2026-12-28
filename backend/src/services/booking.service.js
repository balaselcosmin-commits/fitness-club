import { Booking, GymClass, Membership, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { inTransaction } from '../utils/transaction.js';
import { freeCancellationUntil, isLateCancellation } from './booking.rules.js';
import { chooseMembership, getMembershipState } from './membership.rules.js';

/**
 * Modifică documentul membrului, ca două cereri simultane ale aceluiași om să fie tratate pe rând.
 * Fără asta, ambele ar putea trece de verificarea suprapunerii înainte ca vreuna să fie salvată.
 */
async function lockMember(userId, session) {
  const result = await User.updateOne(
    { _id: userId, role: 'member', active: true },
    { $inc: { bookingVersion: 1 } },
    { session },
  );
  if (result.matchedCount === 0) throw new AppError(403, 'Doar membrii activi pot avea rezervări.');
}

async function assertNoOverlap(userId, gymClass, session) {
  const bookings = await Booking.find({ user: userId, status: 'booked' }).select('gymClass').session(session);
  const conflict = await GymClass.findOne({
    _id: { $in: bookings.map((b) => b.gymClass) },
    startsAt: { $lt: gymClass.endsAt },
    endsAt: { $gt: gymClass.startsAt },
  }).session(session);

  if (!conflict) return;
  if (conflict._id.equals(gymClass._id)) throw new AppError(409, 'Aveți deja o rezervare la această clasă.');
  throw new AppError(409, `Clasa se suprapune cu o altă rezervare: ${conflict.title}.`);
}

async function findPayingMembership(userId, gymClass, session) {
  const memberships = await Membership.find({ user: userId }).session(session);
  const membership = chooseMembership(memberships, gymClass.startsAt);
  if (membership) return membership;

  if (memberships.some((m) => getMembershipState(m, gymClass.startsAt) === 'no_entries')) {
    throw new AppError(409, 'Nu mai aveți intrări disponibile pe abonament.', undefined, 'NO_ENTRIES');
  }
  throw new AppError(403, 'Nu aveți un abonament valabil la data clasei.', undefined, 'NO_MEMBERSHIP');
}

export function bookClass(userId, classId, now = new Date()) {
  return inTransaction(async (session) => {
    await lockMember(userId, session);

    const gymClass = await GymClass.findById(classId).session(session);
    if (!gymClass) throw new AppError(404, 'Clasa nu există.');
    if (gymClass.status !== 'scheduled') throw new AppError(409, 'Clasa a fost anulată.');
    if (gymClass.startsAt <= now) throw new AppError(409, 'Clasa a început deja.');

    await assertNoOverlap(userId, gymClass, session);
    const membership = await findPayingMembership(userId, gymClass, session);

    // Verificarea și ocuparea locului sunt aceeași operație: ultimul loc nu poate fi dat de două ori.
    const seat = await GymClass.updateOne(
      { _id: classId, status: 'scheduled', $expr: { $lt: ['$bookedCount', '$capacity'] } },
      { $inc: { bookedCount: 1 } },
      { session },
    );
    if (seat.modifiedCount === 0) throw new AppError(409, 'Clasa este plină.', undefined, 'CLASS_FULL');

    const entryCharged = membership.entriesLeft !== null;
    if (entryCharged) {
      await Membership.updateOne({ _id: membership._id }, { $inc: { entriesLeft: -1 } }, { session });
    }

    const [booking] = await Booking.create(
      [{ user: userId, gymClass: classId, membership: membership._id, entryCharged }],
      { session },
    );
    return booking;
  });
}

/** Eliberează locul și, dacă este cazul, returnează intrarea. Se apelează doar într-o tranzacție. */
async function releaseBooking(booking, { returnEntry, late = false, reason, now, session }) {
  if (booking.entryCharged && returnEntry) {
    await Membership.updateOne({ _id: booking.membership }, { $inc: { entriesLeft: 1 } }, { session });
    booking.entryCharged = false;
  }
  await GymClass.updateOne({ _id: booking.gymClass }, { $inc: { bookedCount: -1 } }, { session });
  booking.set({ status: 'cancelled', cancelledAt: now, lateCancellation: late, cancelReason: reason });
  return booking.save({ session });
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
    return releaseBooking(booking, { returnEntry: !late, late, reason: 'member', now, session });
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
  }
}

/** Rezervările membrului: cele care urmează și istoricul. */
export async function getUserBookings(userId, now = new Date()) {
  const bookings = await Booking.find({ user: userId })
    .populate({ path: 'gymClass', populate: { path: 'trainer', select: 'name' } })
    .populate('membership', 'planName');

  const items = bookings
    .map((b) => ({ ...b.toJSON(), freeCancellationUntil: freeCancellationUntil(b.gymClass) }))
    .sort((a, b) => a.gymClass.startsAt - b.gymClass.startsAt);
  const isUpcoming = (b) => b.status === 'booked' && b.gymClass.endsAt > now;
  return { upcoming: items.filter(isUpcoming), history: items.filter((b) => !isUpcoming(b)).reverse() };
}
