import mongoose from 'mongoose';
import { CLASS_TYPES } from '../config/constants.js';

/** Un rând din orarul săptămânal: „Yoga, în fiecare luni la 18:00”. */
const classTemplateSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    type: { type: String, required: true, enum: CLASS_TYPES },
    description: { type: String, trim: true, maxlength: 500 },
    trainer: { type: mongoose.ObjectId, ref: 'User', required: true },
    room: { type: String, required: true, trim: true, maxlength: 40 },
    capacity: { type: Number, required: true, min: 1, max: 200, validate: Number.isInteger },
    weekday: { type: Number, required: true, min: 1, max: 7, validate: Number.isInteger }, // 1 = luni ... 7 = duminică
    // Ora României, ca text: ora UTC corespunzătoare diferă între vară și iarnă.
    startTime: { type: String, required: true, match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Ora trebuie să aibă forma HH:mm.'] },
    durationMinutes: { type: Number, required: true, min: 15, max: 240, validate: Number.isInteger },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const ClassTemplate = mongoose.model('ClassTemplate', classTemplateSchema);
