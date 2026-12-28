export const CLASS_TYPES = {
  yoga: 'Yoga',
  spinning: 'Spinning',
  crossfit: 'CrossFit',
  pilates: 'Pilates',
  zumba: 'Zumba',
  functional: 'Funcțional',
};
// Aceeași listă ca în backend/src/config/constants.js.
export const ROOMS = ['Sala Zen', 'Sala Forță', 'Sala Cycling', 'Sala Mare'];
export const ROLES = { member: 'Membru', trainer: 'Antrenor', admin: 'Administrator' };
// Pagina pe care ajunge fiecare rol după autentificare.
export const ROLE_HOME = { member: '/', trainer: '/antrenor', admin: '/admin' };
export const MEMBERSHIP_STATUS = {
  active: 'Activ',
  expired: 'Expirat',
  no_entries: 'Fără intrări',
  upcoming: 'Urmează',
  cancelled: 'Anulat',
};
export const PLAN_NAMES = { monthly: 'Lunar', entries12: '12 intrări', student: 'Student' };

export const formatPrice = (bani) =>
  (bani / 100).toLocaleString('ro-RO', { style: 'currency', currency: 'RON', maximumFractionDigits: 0 });

export const formatPercent = (rate) => (rate === null ? '–' : `${Math.round(rate * 100)}%`);

/** Formele de plural din română: "1 loc", "5 locuri", "20 de locuri". */
export function plural(n, one, many) {
  if (n === 1) return `1 ${one}`;
  const lastTwo = n % 100;
  return `${n} ${n !== 0 && (lastTwo === 0 || lastTwo >= 20) ? 'de ' : ''}${many}`;
}
