// Șabloanele săptămânale și generarea orarului din ele.
import { SCHEDULE_WEEKS } from '../config/constants.js';
import { ClassTemplate, GymClass, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { addHours, startOfLocalWeek } from '../utils/time.js';
import { assertTrainer, changeSchedule } from './class.service.js';
import { buildClassesFromTemplates, planSchedule } from './schedule.rules.js';

export function listTemplates() {
  return ClassTemplate.find().sort({ weekday: 1, startTime: 1, _id: 1 }).populate('trainer', 'name');
}

export async function createTemplate(fields) {
  await assertTrainer(fields.trainer);
  return ClassTemplate.create(fields);
}

/** Modificarea se aplică la următoarea generare; clasele deja create rămân cum sunt. */
export async function updateTemplate(templateId, changes) {
  const template = await ClassTemplate.findById(templateId);
  if (!template) throw new AppError(404, 'Șablonul nu există.');
  if (changes.trainer) await assertTrainer(changes.trainer);
  return template.set(changes).save();
}

/** Clasele deja generate rămân în orar: pot avea rezervări. */
export async function deleteTemplate(templateId) {
  const template = await ClassTemplate.findByIdAndDelete(templateId);
  if (!template) throw new AppError(404, 'Șablonul nu există.');
}

/** Creează clasele care lipsesc din următoarele 4 săptămâni. Poate fi rulată oricând, fără să dubleze orarul. */
export function generateSchedule(now = new Date()) {
  const until = addHours(now, SCHEDULE_WEEKS * 7 * 24);
  return changeSchedule(async (session) => {
    const templates = await ClassTemplate.find({ active: true }).session(session);
    const trainers = await User.find({ role: 'trainer', active: true }).select('_id').session(session);
    // De luni, ca să vedem și clasele deja ținute săptămâna aceasta; o zi în plus, pentru suprapunerile de la capăt.
    const scheduled = await GymClass.find({
      startsAt: { $gte: startOfLocalWeek(now).toJSDate(), $lt: addHours(until, 24) },
    }).session(session);

    const { toCreate, existing, skipped } = planSchedule({
      // Patru săptămâni începând de azi ating, de regulă, cinci săptămâni calendaristice.
      candidates: buildClassesFromTemplates(templates, now, SCHEDULE_WEEKS + 1),
      scheduled,
      activeTrainerIds: new Set(trainers.map((t) => t.id)),
      now,
      until,
    });
    await GymClass.insertMany(toCreate, { session });
    return { created: toCreate.length, existing, skipped };
  });
}
