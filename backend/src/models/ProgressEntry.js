import mongoose from 'mongoose';

/** O înregistrare din jurnalul personal al membrului: greutate, antrenament sau ambele. */
const progressEntrySchema = new mongoose.Schema(
  {
    user: { type: mongoose.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true }, // zi calendaristică, fără oră: "2027-01-15"
    weightKg: { type: Number, min: 25, max: 350 },
    workoutMinutes: { type: Number, min: 1, max: 600, validate: Number.isInteger },
    note: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true },
);
progressEntrySchema.index({ user: 1, date: 1 });

export const ProgressEntry = mongoose.model('ProgressEntry', progressEntrySchema);
