import mongoose from 'mongoose';

/** Un loc pe lista de așteptare. Ordinea este dată de createdAt (și de _id la egalitate). */
const waitlistEntrySchema = new mongoose.Schema(
  {
    user: { type: mongoose.ObjectId, ref: 'User', required: true },
    gymClass: { type: mongoose.ObjectId, ref: 'GymClass', required: true },
    status: { type: String, enum: ['waiting', 'promoted', 'left'], default: 'waiting' },
    promotedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Un membru apare o singură dată în așteptare la aceeași clasă.
waitlistEntrySchema.index(
  { user: 1, gymClass: 1 },
  { unique: true, partialFilterExpression: { status: 'waiting' } },
);
waitlistEntrySchema.index({ gymClass: 1, status: 1, createdAt: 1, _id: 1 });

export const WaitlistEntry = mongoose.model('WaitlistEntry', waitlistEntrySchema);
