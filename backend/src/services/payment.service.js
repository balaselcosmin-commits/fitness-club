// Plata abonamentelor prin Stripe Checkout, în modul de test. Datele cardului nu trec niciodată prin serverul nostru.
import Stripe from 'stripe';
import { ONLINE_PLANS } from '../config/constants.js';
import { env } from '../config/env.js';
import { Membership, MembershipPlan } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { createMembership } from './membership.service.js';

let stripe = env.stripeSecretKey ? new Stripe(env.stripeSecretKey) : null;

/** Înlocuiește clientul Stripe în teste și în modul demo. */
export function setStripeClient(client) {
  stripe = client;
}

function getStripe() {
  if (!stripe) {
    throw new AppError(
      503,
      'Plata online nu este disponibilă momentan. Abonamentul se poate plăti la recepție.',
      undefined,
      'PAYMENTS_DISABLED',
    );
  }
  return stripe;
}

/** Ascunde detaliile unei erori Stripe (cheie greșită, rețea), dar le păstrează în consola serverului. */
function toPaymentError(error) {
  if (error.code === 'resource_missing') return new AppError(404, 'Plata nu există.');
  console.error('Eroare Stripe:', error.message);
  return new AppError(502, 'Serviciul de plăți nu răspunde. Încercați din nou peste câteva minute.');
}

/** Creează pagina de plată și întoarce adresa ei. Abonamentul apare abia după confirmarea plății. */
export async function createCheckout(user, planCode) {
  const client = getStripe();
  if (!ONLINE_PLANS.includes(planCode)) {
    throw new AppError(403, 'Abonamentul de student se activează la recepție, pe baza carnetului.');
  }
  const plan = await MembershipPlan.findOne({ code: planCode, active: true });
  if (!plan) throw new AppError(404, 'Tipul de abonament nu există.');

  const [clientUrl] = env.clientUrls;
  const session = await client.checkout.sessions
    .create({
      mode: 'payment',
      locale: 'ro',
      customer_email: user.email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'ron',
            unit_amount: plan.priceBani,
            product_data: { name: `Abonament ${plan.name}` },
          },
        },
      ],
      // Revin nemodificate în notificare; așa știm cui și ce să activăm.
      metadata: { userId: String(user._id), planCode },
      success_url: `${clientUrl}/cont?plata={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/abonamente?plata=anulata`,
    })
    .catch((error) => {
      throw toPaymentError(error);
    });
  return { url: session.url };
}

/** Activează abonamentul unei plăți încheiate. Apelată din nou pentru aceeași plată, întoarce același abonament. */
async function activatePaidSession(session) {
  const existing = await Membership.findOne({ stripeSessionId: session.id });
  if (existing) return existing;
  try {
    return await createMembership({
      userId: session.metadata.userId,
      planCode: session.metadata.planCode,
      priceBani: session.amount_total,
      stripeSessionId: session.id,
    });
  } catch (error) {
    // Notificarea și întoarcerea în site au ajuns simultan: indexul unic a păstrat un singur abonament.
    if (error.code === 11000) return Membership.findOne({ stripeSessionId: session.id });
    throw error;
  }
}

/** Notificarea Stripe. Semnătura dovedește că vine de la Stripe, deci are nevoie de corpul original, necitit ca JSON. */
export async function handleWebhook(rawBody, signature) {
  if (!env.stripeWebhookSecret) throw new AppError(503, 'Notificările Stripe nu sunt configurate.');
  let event;
  try {
    event = Stripe.webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
  } catch {
    throw new AppError(400, 'Semnătura Stripe nu este validă.');
  }
  // Unele metode de plată se confirmă mai târziu, printr-un al doilea eveniment.
  const isCheckout = ['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type);
  const session = event.data.object;
  if (!isCheckout || session.payment_status !== 'paid' || !session.metadata?.planCode) return;
  await activatePaidSession(session);
}

/**
 * Întoarcerea membrului de pe pagina Stripe. Întrebăm direct Stripe dacă plata s-a încheiat,
 * ca abonamentul să apară imediat, chiar dacă notificarea întârzie.
 */
export async function confirmCheckout(user, sessionId) {
  const session = await getStripe()
    .checkout.sessions.retrieve(sessionId)
    .catch((error) => {
      throw toPaymentError(error);
    });
  if (session.metadata?.userId !== String(user._id)) throw new AppError(403, 'Plata aparține altui cont.');
  if (session.payment_status !== 'paid') throw new AppError(409, 'Plata nu este încă finalizată.');
  return activatePaidSession(session);
}
