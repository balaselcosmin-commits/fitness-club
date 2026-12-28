import mongoose from 'mongoose';

/** Rezervarea unui membru la o clasă. Anularea schimbă starea, nu șterge documentul. */
const bookingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.ObjectId, ref: 'User', required: true },
    gymClass: { type: mongoose.ObjectId, ref: 'GymClass', required: true },
    membership: { type: mongoose.ObjectId, ref: 'Membership', required: true },
    status: { type: String, enum: ['booked', 'cancelled'], default: 'booked' },
    // true cât timp rezervarea consumă o intrare; devine false când intrarea este returnată
    entryCharged: { type: Boolean, default: false },
    fromWaitlist: { type: Boolean, default: false }, // locul a fost obținut prin promovare automată
    cancelledAt: { type: Date, default: null },
    // cine a provocat anularea: membrul, anularea clasei sau dezactivarea contului
    cancelReason: { type: String, enum: ['member', 'class', 'account'] },
    lateCancellation: { type: Boolean, default: false },
    reminderSentAt: { type: Date, default: null }, // când a fost trimis mementoul prin e-mail
    attendance: { type: String, enum: ['unmarked', 'present', 'absent'], default: 'unmarked' },
  },
  { timestamps: true },
);

// O singură rezervare activă pe membru și clasă. Indexul este parțial: cele anulate
// nu contează, deci membrul poate rezerva din nou după anulare.
bookingSchema.index(
  { user: 1, gymClass: 1 },
  { unique: true, partialFilterExpression: { status: 'booked' } },
);
bookingSchema.index({ gymClass: 1, status: 1 });

export const Booking = mongoose.model('Booking', bookingSchema);
