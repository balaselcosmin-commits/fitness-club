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

/**
 * Alege abonamentul care plătește o clasă. Preferă unul nelimitat, ca să nu consume intrări
 * degeaba, apoi pe cel care expiră primul. Întoarce null dacă niciunul nu este valabil.
 */
export function chooseMembership(memberships, at) {
  const usable = memberships.filter((m) => isMembershipUsable(m, at));
  usable.sort(
    (a, b) => Number(a.entriesLeft !== null) - Number(b.entriesLeft !== null) || a.endsAt - b.endsAt,
  );
  return usable[0] ?? null;
}

/**
 * Când începe un abonament nou. Dacă membrul are deja unul nelimitat, cel nou îl continuă,
 * ca să nu piardă zilele plătite. Altfel începe imediat.
 */
export function nextMembershipStart(memberships, now) {
  const unlimitedEnds = memberships
    .filter((m) => m.entriesLeft === null && ['active', 'upcoming'].includes(getMembershipState(m, now)))
    .map((m) => m.endsAt.getTime());
  return new Date(Math.max(now.getTime(), ...unlimitedEnds));
}
