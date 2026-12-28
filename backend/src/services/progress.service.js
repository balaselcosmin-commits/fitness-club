// Jurnalul personal al membrului. Fiecare interogare conține și `user`, deci nimeni nu ajunge la datele altuia.
import { ProgressEntry } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

export const listProgress = (userId) => ProgressEntry.find({ user: userId }).sort({ date: 1, createdAt: 1 });

export const addProgress = (userId, entry) => ProgressEntry.create({ ...entry, user: userId });

export async function removeProgress(userId, id) {
  const { deletedCount } = await ProgressEntry.deleteOne({ _id: id, user: userId });
  if (!deletedCount) throw new AppError(404, 'Înregistrarea nu există.');
}
