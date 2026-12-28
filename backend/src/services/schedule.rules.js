// Transformă șablonul săptămânal în clase cu dată concretă. Funcții pure, folosite de datele demo
// și de generarea orarului pe 4 săptămâni.
import { addMinutes, localSlotToUtc, overlaps, startOfLocalWeek } from '../utils/time.js';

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

/** Șablonul și săptămâna (ora României) din care face parte o clasă. */
const weekKey = (gymClass) => `${gymClass.template}|${startOfLocalWeek(gymClass.startsAt).toISODate()}`;

/**
 * Alege ce clase pot fi adăugate în orar. Un șablon dă cel mult o clasă pe săptămână: dacă aceasta a fost
 * mutată sau anulată între timp, nu o creăm din nou. Clasele care se suprapun cu altele sunt raportate, nu create.
 */
export function planSchedule({ candidates, scheduled, activeTrainerIds, now, until }) {
  const generated = new Set(scheduled.filter((c) => c.template).map(weekKey));
  const occupied = scheduled.filter((c) => c.status === 'scheduled');
  const plan = { toCreate: [], existing: 0, skipped: [] };

  for (const candidate of candidates.filter((c) => c.startsAt > now && c.startsAt < until)) {
    if (generated.has(weekKey(candidate))) {
      plan.existing += 1;
      continue;
    }
    const sameTime = occupied.filter((c) => overlaps(c, candidate));
    const roomConflict = sameTime.find((c) => c.room === candidate.room);
    const trainerConflict = sameTime.find((c) => String(c.trainer) === String(candidate.trainer));

    let reason = null;
    if (!activeTrainerIds.has(String(candidate.trainer))) reason = 'Antrenorul nu mai este activ.';
    else if (roomConflict) reason = `Sala este ocupată în acest interval (${roomConflict.title}).`;
    else if (trainerConflict) reason = `Antrenorul are altă clasă în acest interval (${trainerConflict.title}).`;

    if (reason) {
      plan.skipped.push({ template: candidate.template, title: candidate.title, startsAt: candidate.startsAt, reason });
    } else {
      plan.toCreate.push(candidate);
      occupied.push(candidate); // următoarele clase din aceeași generare țin cont și de aceasta
    }
  }
  return plan;
}
