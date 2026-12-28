import mongoose from 'mongoose';

const isInteger = { validator: Number.isInteger, message: 'Valoarea trebuie să fie un număr întreg.' };

/** Tipul de abonament aflat în vânzare (lunar, 12 intrări, student). */
const membershipPlanSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, enum: ['monthly', 'entries12', 'student'], unique: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 300 },
    // În bani, număr întreg: 18000 = 180,00 lei. Evităm erorile de rotunjire ale numerelor zecimale.
    priceBani: { type: Number, required: true, min: 1, validate: isInteger },
    durationDays: { type: Number, required: true, min: 1, validate: isInteger },
    entries: {
      type: Number,
      default: null, // null = nelimitat
      min: 1,
      validate: { validator: (v) => v === null || Number.isInteger(v), message: isInteger.message },
    },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const MembershipPlan = mongoose.model('MembershipPlan', membershipPlanSchema);
