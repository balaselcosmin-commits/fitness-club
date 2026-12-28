import mongoose from 'mongoose';
import { getMembershipState } from '../services/membership.rules.js';

const integerOrNull = {
  validator: (v) => v === null || Number.isInteger(v),
  message: 'Numărul de intrări trebuie să fie întreg.',
};

/** Abonamentul cumpărat de un membru. */
const membershipSchema = new mongoose.Schema(
  {
    user: { type: mongoose.ObjectId, ref: 'User', required: true },
    plan: { type: mongoose.ObjectId, ref: 'MembershipPlan', required: true },
    // Copii din momentul cumpărării: dacă planul își schimbă prețul, istoricul rămâne corect.
    planName: { type: String, required: true },
    priceBani: { type: Number, required: true, min: 0, validate: Number.isInteger },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    entriesTotal: { type: Number, default: null, min: 1, validate: integerOrNull }, // null = nelimitat
    entriesLeft: { type: Number, default: null, min: 0, validate: integerOrNull },
    cancelledAt: { type: Date, default: null },
    stripeSessionId: { type: String }, // plata online; lipsește la abonamentele plătite la recepție
  },
  { timestamps: true },
);

membershipSchema.pre('validate', function checkConsistency() {
  if (this.startsAt && this.endsAt && this.endsAt <= this.startsAt) {
    this.invalidate('endsAt', 'Abonamentul trebuie să se termine după ce începe.');
  }
  const limited = this.entriesTotal !== null;
  if (limited !== (this.entriesLeft !== null) || (limited && this.entriesLeft > this.entriesTotal)) {
    this.invalidate('entriesLeft', 'Intrările rămase nu corespund cu totalul abonamentului.');
  }
});

// Căutarea abonamentului valabil al unui membru la data unei clase
membershipSchema.index({ user: 1, endsAt: 1 });

// O plată activează un singur abonament, chiar dacă Stripe trimite notificarea de mai multe ori.
membershipSchema.index(
  { stripeSessionId: 1 },
  { unique: true, partialFilterExpression: { stripeSessionId: { $exists: true } } },
);

// Câmp virtual: apare în JSON, dar nu este salvat în baza de date.
membershipSchema.virtual('state').get(function state() {
  return getMembershipState(this);
});
membershipSchema.set('toJSON', { virtuals: true });

export const Membership = mongoose.model('Membership', membershipSchema);
