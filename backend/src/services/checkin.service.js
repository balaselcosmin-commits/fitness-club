// Intrarea în club cu cod QR: verifică accesul membrului și îi notează prezența la clasă.
import { ATTENDANCE_OPENS_MINUTES } from '../config/constants.js';
import { Booking, GymClass, Membership, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { addMinutes } from '../utils/time.js';
import { verifyCheckinToken } from '../utils/token.js';
import { chooseMembership } from './membership.rules.js';

export async function checkIn(token, now = new Date()) {
  const userId = verifyCheckinToken(token);
  const member = await User.findOne({ _id: userId, role: 'member' });
  if (!member?.active) throw new AppError(403, 'Contul nu este activ.');

  // Clasa în desfășurare sau cea care începe curând; un membru nu poate avea două rezervări suprapuse.
  const classes = await GymClass.find({
    status: 'scheduled',
    startsAt: { $lte: addMinutes(now, ATTENDANCE_OPENS_MINUTES) },
    endsAt: { $gt: now },
  }).sort({ startsAt: 1 });
  const booked = await Booking.find({ user: userId, status: 'booked', gymClass: { $in: classes.map((c) => c._id) } });
  const gymClass = classes.find((c) => booked.some((b) => b.gymClass.equals(c._id))) ?? null;

  if (gymClass) {
    await Booking.updateOne({ user: userId, gymClass: gymClass._id, status: 'booked' }, { attendance: 'present' });
  } else if (!chooseMembership(await Membership.find({ user: userId }), now)) {
    // Cine are clasă rezervată a plătit deja intrarea, chiar dacă a fost ultima din abonament.
    throw new AppError(403, `${member.name} nu are un abonament valabil.`, undefined, 'NO_MEMBERSHIP');
  }
  return {
    member: member.name,
    gymClass: gymClass && { title: gymClass.title, room: gymClass.room, startsAt: gymClass.startsAt },
  };
}
