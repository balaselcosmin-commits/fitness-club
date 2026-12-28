// Transformă șablonul săptămânal în clase cu dată concretă. Funcție pură, folosită de datele demo
// și, la pasul 7, de generarea orarului pe 4 săptămâni.
import { addMinutes, localSlotToUtc, startOfLocalWeek } from '../utils/time.js';

/** Începe cu săptămâna în care se află `from` și generează `weeks` săptămâni. */
export function buildClassesFromTemplates(templates, from, weeks) {
  const monday = startOfLocalWeek(from);
  const classes = [];

  for (let week = 0; week < weeks; week += 1) {
    for (const template of templates) {
      const startsAt = localSlotToUtc(monday, template.weekday, week, template.startTime);
      classes.push({
        title: template.title,
        type: template.type,
        description: template.description,
        trainer: template.trainer,
        room: template.room,
        capacity: template.capacity,
        startsAt,
        endsAt: addMinutes(startsAt, template.durationMinutes),
        template: template._id,
      });
    }
  }
  return classes.sort((a, b) => a.startsAt - b.startsAt);
}
