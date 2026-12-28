import { Membership, MembershipPlan, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { addHours } from '../utils/time.js';
import { chooseMembership, nextMembershipStart } from './membership.rules.js';

export function listPlans() {
  return MembershipPlan.find({ active: true }).sort({ priceBani: 1 });
}

export async function getUserMemberships(userId, now = new Date()) {
  const items = await Membership.find({ user: userId }).sort({ endsAt: -1 });
  return { current: chooseMembership(items, now), items };
}

/** Creează un abonament. Îl folosesc administratorul (plată la recepție) și plata online, cu `stripeSessionId`. */
export async function createMembership({ userId, planCode, stripeSessionId, priceBani, now = new Date() }) {
  const [user, plan, existing] = await Promise.all([
    User.findOne({ _id: userId, role: 'member', active: true }),
    MembershipPlan.findOne({ code: planCode, active: true }),
    Membership.find({ user: userId }),
  ]);
  if (!user) throw new AppError(404, 'Membrul nu există sau este dezactivat.');
  if (!plan) throw new AppError(404, 'Tipul de abonament nu există.');

  const startsAt = nextMembershipStart(existing, now);
  return Membership.create({
    user: user._id,
    plan: plan._id,
    planName: plan.name,
    // Prețul vine din baza de date sau, la plata online, din suma încasată de Stripe; niciodată de la client.
    priceBani: priceBani ?? plan.priceBani,
    startsAt,
    endsAt: addHours(startsAt, plan.durationDays * 24),
    entriesTotal: plan.entries,
    entriesLeft: plan.entries,
    stripeSessionId,
  });
}
