import mongoose from 'mongoose';
import { ROLES } from '../config/constants.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Numele este obligatoriu.'], trim: true, minlength: 2, maxlength: 80 },
    email: {
      type: String,
      required: [true, 'Adresa de e-mail este obligatorie.'],
      trim: true,
      lowercase: true, // Ana@x.ro și ana@x.ro sunt același cont
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Adresa de e-mail nu este validă.'],
      unique: true,
    },
    // select: false -> hash-ul nu este citit din bază decât dacă îl cerem explicit (la autentificare)
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'member', index: true },
    phone: { type: String, trim: true, maxlength: 20 },
    bio: { type: String, trim: true, maxlength: 500 }, // prezentarea antrenorului
    active: { type: Boolean, default: true }, // dezactivăm contul în loc să-l ștergem, ca să păstrăm istoricul
    // Crește la fiecare rezervare sau anulare, ca cererile simultane ale aceluiași membru să fie tratate pe rând.
    bookingVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true },
);

// A doua protecție: hash-ul nu ajunge în JSON nici imediat după creare, când este încă în memorie.
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.passwordHash;
    delete ret.bookingVersion;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
