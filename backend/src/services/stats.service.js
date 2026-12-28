// Statistici de prezență pentru administrator, calculate de MongoDB prin agregări.
import { TIME_ZONE } from '../config/constants.js';
import { Booking, GymClass } from '../models/index.js';
import { addHours } from '../utils/time.js';

const TOP_MEMBERS = 5;

/** Grupează clasele după o cheie. Gradul de ocupare = rezervări / locuri, nu media procentelor claselor. */
const occupancyBy = (key) => [
  { $group: { _id: key, classes: { $sum: 1 }, booked: { $sum: '$bookedCount' }, capacity: { $sum: '$capacity' } } },
  { $project: { _id: 0, key: '$_id', classes: 1, booked: 1, capacity: 1, rate: { $divide: ['$booked', '$capacity'] } } },
  { $sort: { key: 1 } },
];

/** Clasele care au început în ultimele `days` zile. Cele anulate și cele viitoare nu se numără. */
export async function getStats({ days }, now = new Date()) {
  const held = { status: 'scheduled', startsAt: { $gte: addHours(now, -24 * days), $lte: now } };
  const classIds = await GymClass.distinct('_id', held);
  const bookings = { gymClass: { $in: classIds }, status: 'booked' };

  const [[occupancy], attendance, topMembers] = await Promise.all([
    GymClass.aggregate([
      { $match: held },
      {
        $facet: {
          total: occupancyBy(null),
          byClass: occupancyBy('$title'),
          // Ora României: aceeași clasă de la 18:00 rămâne la 18 și vara, și iarna.
          byHour: occupancyBy({ $hour: { date: '$startsAt', timezone: TIME_ZONE } }),
        },
      },
    ]),
    Booking.aggregate([{ $match: bookings }, { $group: { _id: '$attendance', count: { $sum: 1 } } }]),
    // Activitatea se măsoară în prezențe, nu în rezervări: cine nu vine nu este activ.
    Booking.aggregate([
      { $match: { ...bookings, attendance: 'present' } },
      { $group: { _id: '$user', visits: { $sum: 1 } } },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $project: { visits: 1, name: { $first: '$user.name' } } },
      { $sort: { visits: -1, name: 1 } },
      { $limit: TOP_MEMBERS },
    ]),
  ]);

  const total = occupancy.total[0];
  const { present = 0, absent = 0 } = Object.fromEntries(attendance.map((a) => [a._id, a.count]));
  return {
    classes: total?.classes ?? 0,
    bookings: total?.booked ?? 0,
    occupancyRate: total?.rate ?? null,
    // Doar din prezențele notate; null = antrenorii nu au notat încă nimic.
    attendanceRate: present + absent > 0 ? present / (present + absent) : null,
    byClass: occupancy.byClass,
    byHour: occupancy.byHour,
    topMembers,
  };
}
