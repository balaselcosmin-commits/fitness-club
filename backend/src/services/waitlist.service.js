import { GymClass, WaitlistEntry } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { inTransaction } from '../utils/transaction.js';
import { assertNoOverlap, findOpenClass, findPayingMembership, lockMember, reserveSeat } from './booking.steps.js';

const QUEUE_ORDER = { createdAt: 1, _id: 1 };

/**
 * Recalculează numărul celor care așteaptă. Modifică documentul clasei, deci o înscriere și o anulare
 * simultane sunt tratate pe rând: nimeni nu rămâne în așteptare la o clasă care tocmai are un loc liber.
 */
async function syncWaitlistCount(classId, session) {
  const waitlistCount = await WaitlistEntry.countDocuments({ gymClass: classId, status: 'waiting' }).session(session);
  await GymClass.updateOne({ _id: classId }, { waitlistCount }, { session });
}

/** Locul în listă, începând de la 1. */
async function getPosition(entry, session = null) {
  const ahead = await WaitlistEntry.countDocuments({
    gymClass: entry.gymClass?._id ?? entry.gymClass,
    status: 'waiting',
    $or: [{ createdAt: { $lt: entry.createdAt } }, { createdAt: entry.createdAt, _id: { $lt: entry._id } }],
  }).session(session);
  return ahead + 1;
}

/** Înscrierea nu consumă o intrare, dar cere aceleași condiții ca o rezervare. */
export function joinWaitlist(userId, classId, now = new Date()) {
  return inTransaction(async (session) => {
    await lockMember(userId, session);
    const gymClass = await findOpenClass(classId, now, session);
    if (await WaitlistEntry.exists({ user: userId, gymClass: classId, status: 'waiting' }).session(session)) {
      throw new AppError(409, 'Sunteți deja pe lista de așteptare.');
    }
    await assertNoOverlap(userId, gymClass, session);
    await findPayingMembership(userId, gymClass, session);
    if (gymClass.bookedCount < gymClass.capacity) {
      throw new AppError(409, 'Clasa are locuri libere, deci o puteți rezerva direct.', undefined, 'HAS_FREE_SPOTS');
    }

    const [entry] = await WaitlistEntry.create([{ user: userId, gymClass: classId }], { session });
    await syncWaitlistCount(classId, session);
    return { ...entry.toJSON(), position: await getPosition(entry, session) };
  });
}

/** Scoate membrul de pe listă; întoarce false dacă nu era înscris. */
export async function closeWaitlistEntry(userId, classId, status, now, session) {
  const result = await WaitlistEntry.updateOne(
    { user: userId, gymClass: classId, status: 'waiting' },
    { status, promotedAt: status === 'promoted' ? now : null },
    { session },
  );
  if (result.modifiedCount === 0) return false;
  await syncWaitlistCount(classId, session);
  return true;
}

export function leaveWaitlist(userId, classId, now = new Date()) {
  return inTransaction(async (session) => {
    if (!(await closeWaitlistEntry(userId, classId, 'left', now, session))) {
      throw new AppError(404, 'Nu sunteți pe lista de așteptare a acestei clase.');
    }
  });
}

/**
 * Ocupă locurile libere cu membrii care așteaptă, în ordinea înscrierii. Fiecare trece din nou prin
 * verificările unei rezervări, pentru că între timp abonamentul sau programul lui s-ar fi putut schimba.
 * Cei neeligibili sunt săriți, dar rămân pe listă. Se apelează în tranzacția care a eliberat locul.
 */
export async function promoteFromWaitlist(classId, now, session) {
  const gymClass = await GymClass.findById(classId).session(session);
  if (gymClass.status !== 'scheduled' || gymClass.startsAt <= now) return;
  let freeSpots = gymClass.capacity - gymClass.bookedCount;
  if (freeSpots <= 0) return;

  const queue = await WaitlistEntry.find({ gymClass: classId, status: 'waiting' }).sort(QUEUE_ORDER).session(session);
  for (const { user: userId } of queue) {
    if (freeSpots === 0) break;
    try {
      await lockMember(userId, session);
      await assertNoOverlap(userId, gymClass, session);
      const membership = await findPayingMembership(userId, gymClass, session);
      await reserveSeat({ userId, classId, membership, fromWaitlist: true, session });
    } catch (error) {
      if (error instanceof AppError) continue; // neeligibil acum: trecem la următorul
      throw error; // eroare a bazei de date: tranzacția se reia sau se anulează
    }
    await closeWaitlistEntry(userId, classId, 'promoted', now, session);
    freeSpots -= 1;
  }
}

/** Clasa a fost anulată de club. */
export async function closeClassWaitlist(classId, session) {
  await WaitlistEntry.updateMany({ gymClass: classId, status: 'waiting' }, { status: 'left' }, { session });
  await syncWaitlistCount(classId, session);
}

/** Contul nu mai este de membru activ. */
export async function leaveAllWaitlists(userId, session) {
  const entries = await WaitlistEntry.find({ user: userId, status: 'waiting' }).session(session);
  for (const entry of entries) {
    await entry.set({ status: 'left' }).save({ session });
    await syncWaitlistCount(entry.gymClass, session);
  }
}

/** Listele pe care așteaptă membrul, la clase care nu au început încă. */
export async function getUserWaitlist(userId, now) {
  const entries = await WaitlistEntry.find({ user: userId, status: 'waiting' })
    .populate({ path: 'gymClass', populate: { path: 'trainer', select: 'name' } });
  const upcoming = entries
    .filter((entry) => entry.gymClass.startsAt > now)
    .sort((a, b) => a.gymClass.startsAt - b.gymClass.startsAt);
  return Promise.all(upcoming.map(async (entry) => ({ ...entry.toJSON(), position: await getPosition(entry) })));
}

/** Pentru antrenor: cine așteaptă, în ordine. */
export function listClassWaitlist(classId) {
  return WaitlistEntry.find({ gymClass: classId, status: 'waiting' })
    .sort(QUEUE_ORDER)
    .select('user createdAt')
    .populate('user', 'name');
}
