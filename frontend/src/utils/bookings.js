// Orarul public nu știe ce a rezervat fiecare membru, așa că îl completăm cu răspunsul de la /bookings/me.
import { classesApi } from '../api/endpoints.js';

/** Toate locurile membrului, cu `myBooking` în forma folosită de cardurile din orar. */
export function toMyClasses({ upcoming, waitlist }) {
  return [
    ...upcoming.map((b) => ({
      ...b.gymClass,
      myBooking: { status: 'booked', freeCancellationUntil: b.freeCancellationUntil },
    })),
    ...waitlist.map((e) => ({ ...e.gymClass, myBooking: { status: 'waiting', position: e.position } })),
  ].sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
}

/** Clasele dintr-un interval. Pentru un membru autentificat, include și rezervările lui. */
export async function loadClasses(user, range) {
  const [classes, mine] = await Promise.all([
    classesApi.list(range),
    user?.role === 'member' ? classesApi.myBookings() : null,
  ]);
  if (!mine) return classes;
  const byClass = new Map(toMyClasses(mine).map((c) => [c._id, c.myBooking]));
  return classes.map((c) => ({ ...c, myBooking: byClass.get(c._id) }));
}

/** Serverul decide; aici doar avertizăm membrul înainte să apese butonul. */
export const isLateNow = (myBooking) => new Date() > new Date(myBooking.freeCancellationUntil);
