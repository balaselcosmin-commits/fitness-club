import { GymClass, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { inTransaction } from '../utils/transaction.js';
import { releaseFutureBookings } from './booking.service.js';
import { leaveAllWaitlists } from './waitlist.service.js';

/** Caracterele speciale din căutare devin text obișnuit, nu expresie regulată. */
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listUsers({ role, search, page, limit }) {
  const filter = {};
  if (role) filter.role = role;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const [items, total] = await Promise.all([
    User.find(filter).sort({ name: 1, _id: 1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);
  return { items, total, page, pages: Math.ceil(total / limit) };
}

/** Schimbă rolul sau starea unui cont. Un membru dezactivat își pierde rezervările viitoare și locurile de pe listele de așteptare. */
export async function updateUser(admin, userId, changes) {
  // Astfel rămâne mereu cel puțin un administrator: cel care face modificarea.
  if (admin._id.equals(userId)) throw new AppError(409, 'Nu vă puteți modifica propriul rol sau propria stare.');

  const now = new Date();
  return inTransaction(async (session) => {
    const user = await User.findById(userId).session(session);
    if (!user) throw new AppError(404, 'Utilizatorul nu există.');

    const next = { role: user.role, active: user.active, ...changes };
    if (user.role === 'trainer' && (next.role !== 'trainer' || !next.active)) {
      const hasClasses = await GymClass.exists({ trainer: userId, status: 'scheduled', startsAt: { $gt: now } }).session(session);
      if (hasClasses) throw new AppError(409, 'Antrenorul are clase viitoare. Realocați-le sau anulați-le mai întâi.');
    }

    if (user.role === 'member' && (next.role !== 'member' || !next.active)) {
      await leaveAllWaitlists(userId, session);
      await releaseFutureBookings(userId, now, session);
    }

    return user.set(next).save({ session });
  });
}
