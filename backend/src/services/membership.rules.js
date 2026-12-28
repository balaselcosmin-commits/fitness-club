// Reguli pure despre abonamente (fără bază de date), ușor de testat.

/**
 * Starea abonamentului la un moment dat. O calculăm, nu o salvăm:
 * altfel ar trebui actualizată în baza de date în clipa în care expiră.
 * `at` poate fi data clasei, pentru că abonamentul trebuie să fie valabil atunci.
 */
export function getMembershipState(membership, at = new Date()) {
  if (membership.cancelledAt) return 'cancelled';
  if (at < membership.startsAt) return 'upcoming';
  if (at >= membership.endsAt) return 'expired';
  // entriesLeft === null înseamnă intrări nelimitate
  if (membership.entriesLeft !== null && membership.entriesLeft <= 0) return 'no_entries';
  return 'active';
}

export function isMembershipUsable(membership, at) {
  return getMembershipState(membership, at) === 'active';
}
