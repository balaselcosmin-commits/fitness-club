import mongoose from 'mongoose';

/** Un document pe care tranzacțiile îl modifică doar ca să se aștepte una pe alta. */
const lockSchema = new mongoose.Schema({ _id: String, version: { type: Number, default: 0 } });

export const Lock = mongoose.model('Lock', lockSchema);
