import mongoose from 'mongoose';
import { CLASS_TYPES } from '../config/constants.js';

/** O clasă cu dată concretă. Se numește GymClass pentru că `class` este cuvânt rezervat în JavaScript. */
const gymClassSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    type: { type: String, required: true, enum: CLASS_TYPES },
    description: { type: String, trim: true, maxlength: 500 },
    trainer: { type: mongoose.ObjectId, ref: 'User', required: true },
    room: { type: String, required: true, trim: true, maxlength: 40 },
    capacity: { type: Number, required: true, min: 1, max: 200, validate: Number.isInteger },
    // Numărul de rezervări active, ținut aici pentru a verifica și ocupa locul printr-o singură operație atomică.
    bookedCount: { type: Number, default: 0, min: 0, validate: Number.isInteger },
    waitlistCount: { type: Number, default: 0, min: 0 }, // câți membri așteaptă un loc
    startsAt: { type: Date, required: true }, // UTC
    endsAt: { type: Date, required: true },
    status: { type: String, enum: ['scheduled', 'cancelled'], default: 'scheduled' },
    template: { type: mongoose.ObjectId, ref: 'ClassTemplate' }, // lipsește la clasele adăugate manual
  },
  { timestamps: true, collection: 'classes' },
);

gymClassSchema.pre('validate', function checkConsistency() {
  if (this.startsAt && this.endsAt && this.endsAt <= this.startsAt) {
    this.invalidate('endsAt', 'Clasa trebuie să se termine după ce începe.');
  }
  if (this.bookedCount > this.capacity) {
    this.invalidate('capacity', 'Capacitatea nu poate fi mai mică decât numărul de rezervări.');
  }
});

gymClassSchema.index({ startsAt: 1 });
gymClassSchema.index({ trainer: 1, startsAt: 1 });
// Același șablon nu poate produce de două ori aceeași clasă, chiar dacă generarea rulează de mai multe ori.
gymClassSchema.index(
  { template: 1, startsAt: 1 },
  { unique: true, partialFilterExpression: { template: { $exists: true } } },
);

gymClassSchema.virtual('freeSpots').get(function freeSpots() {
  return Math.max(0, this.capacity - this.bookedCount);
});
gymClassSchema.set('toJSON', { virtuals: true });

export const GymClass = mongoose.model('GymClass', gymClassSchema);
