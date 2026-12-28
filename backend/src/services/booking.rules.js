import { FREE_CANCELLATION_HOURS } from '../config/constants.js';
import { addHours } from '../utils/time.js';

export function freeCancellationUntil(gymClass) {
  return addHours(gymClass.startsAt, -FREE_CANCELLATION_HOURS);
}

/** Exact cu 2 ore înainte, anularea este încă gratuită. */
export function isLateCancellation(gymClass, now) {
  return now > freeCancellationUntil(gymClass);
}
