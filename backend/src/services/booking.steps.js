// Pașii din care sunt făcute rezervarea, anularea și promovarea de pe lista de așteptare.
// Toți se apelează doar într-o tranzacție și primesc `session`.
import { Booking, GymClass, Membership, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { chooseMembership, getMembershipState } from './membership.rules.js';

/**
 * Modifică documentul membrului, ca două cereri simultane ale aceluiași om să fie tratate pe rând.
 * Fără asta, ambele ar putea trece de verificarea suprapunerii înainte ca vreuna să fie salvată.
 */
export async function lockMember(userId, session) {
  const result = await User.updateOne(
    { _id: userId, role: 'member', active: true },
    { $inc: { bookingVersion: 1 } },
    { session },
  );
  if (result.matchedCount === 0) throw new AppError(403, 'Doar membrii activi pot avea rezervări.');
}

export async function assertNoOverlap(userId, gymClass, session) {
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

export async function findPayingMembership(userId, gymClass, session) {
  const memberships = await Membership.find({ user: userId }).session(session);
  const membership = chooseMembership(memberships, gymClass.startsAt);
  if (membership) return membership;

  if (memberships.some((m) => getMembershipState(m, gymClass.startsAt) === 'no_entries')) {
    throw new AppError(409, 'Nu mai aveți intrări disponibile pe abonament.', undefined, 'NO_ENTRIES');
  }
  throw new AppError(403, 'Nu aveți un abonament valabil la data clasei.', undefined, 'NO_MEMBERSHIP');
}

/** Clasa trebuie să existe, să fie programată și să nu fi început. */
export async function findOpenClass(classId, now, session) {
  const gymClass = await GymClass.findById(classId).session(session);
  if (!gymClass) throw new AppError(404, 'Clasa nu există.');
  if (gymClass.status !== 'scheduled') throw new AppError(409, 'Clasa a fost anulată.');
  if (gymClass.startsAt <= now) throw new AppError(409, 'Clasa a început deja.');
  return gymClass;
}

/** Ocupă un loc, consumă o intrare (dacă abonamentul are număr limitat) și salvează rezervarea. */
export async function reserveSeat({ userId, classId, membership, fromWaitlist = false, session }) {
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
    [{ user: userId, gymClass: classId, membership: membership._id, entryCharged, fromWaitlist }],
    { session },
  );
  return booking;
}

/** Eliberează locul și, dacă este cazul, returnează intrarea. */
export async function releaseBooking(booking, { returnEntry, late = false, reason, now, session }) {
  if (booking.entryCharged && returnEntry) {
    await Membership.updateOne({ _id: booking.membership }, { $inc: { entriesLeft: 1 } }, { session });
    booking.entryCharged = false;
  }
  await GymClass.updateOne({ _id: booking.gymClass }, { $inc: { bookedCount: -1 } }, { session });
  booking.set({ status: 'cancelled', cancelledAt: now, lateCancellation: late, cancelReason: reason });
  return booking.save({ session });
}
