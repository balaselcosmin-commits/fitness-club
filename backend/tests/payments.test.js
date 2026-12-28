import request from 'supertest';
import Stripe from 'stripe';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { assertStripeTestKey, env } from '../src/config/env.js';
import { Membership, MembershipPlan, User } from '../src/models/index.js';
import { setStripeClient } from '../src/services/payment.service.js';
import { connectTestDb, disconnectTestDb } from './helpers/db.js';
import { api, createPlans, createUser } from './helpers/fixtures.js';

let member, sessions;
const paidSession = (changes) => ({
  id: 'cs_test_1',
  payment_status: 'paid',
  amount_total: 24000,
  metadata: { userId: String(member._id), planCode: 'entries12' },
  ...changes,
});
/** Trimite o notificare semnată exact cum o semnează Stripe. */
function sendWebhook(session, { type = 'checkout.session.completed', secret = env.stripeWebhookSecret } = {}) {
  const payload = JSON.stringify({ id: 'evt_1', object: 'event', type, data: { object: session } });
  const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret });
  return request(app)
    .post('/api/memberships/webhook')
    .set('Content-Type', 'application/json')
    .set('stripe-signature', signature)
    .send(payload);
}
const confirm = (user, sessionId = 'cs_test_1') => api(user).post('/memberships/confirm', { sessionId });

beforeAll(async () => {
  await connectTestDb('test-payments');
  await Promise.all([User, Membership, MembershipPlan].map((m) => m.init()));
});
afterAll(disconnectTestDb);
beforeEach(async () => {
  await Promise.all([User, Membership, MembershipPlan].map((m) => m.deleteMany()));
  await createPlans();
  member = await createUser();
  sessions = {
    create: vi.fn(async () => ({ id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' })),
    retrieve: vi.fn(async () => paidSession()),
  };
  setStripeClient({ checkout: { sessions } });
});

describe('Pagina de plată', () => {
  it('folosește prețul de pe server și nu activează nimic înainte de plată', async () => {
    const res = await api(member).post('/memberships/checkout', { plan: 'entries12', priceBani: 1 });
    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
    const [params] = sessions.create.mock.calls[0];
    expect(params.line_items[0].price_data).toMatchObject({ currency: 'ron', unit_amount: 24000 });
    expect(params.metadata).toEqual({ userId: String(member._id), planCode: 'entries12' });
    expect(await Membership.countDocuments()).toBe(0);
  });

  it('este doar pentru membri, iar abonamentul de student se activează la recepție', async () => {
    const buy = (user, plan) => api(user).post('/memberships/checkout', { plan });
    expect((await buy(null, 'monthly')).status).toBe(401);
    expect((await buy(await createUser('trainer'), 'monthly')).status).toBe(403);
    expect((await buy(member, 'gratis')).status).toBe(400);
    expect((await buy(member, 'student')).body.message).toContain('recepție');
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it('fără cheie răspunde 503, iar o eroare Stripe devine 502 fără detalii', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    sessions.create.mockRejectedValue(new Error('Invalid API Key provided: sk_test_x'));
    const failed = await api(member).post('/memberships/checkout', { plan: 'monthly' });
    expect(failed.status).toBe(502);
    expect(failed.body.message).not.toContain('sk_test');
    log.mockRestore();
    setStripeClient(null);
    const disabled = await api(member).post('/memberships/checkout', { plan: 'monthly' });
    expect(disabled.status).toBe(503);
    expect(disabled.body.code).toBe('PAYMENTS_DISABLED');
  });

  it('acceptă doar chei de test', () => {
    expect(() => assertStripeTestKey('sk_live_123')).toThrow('sk_test_');
    expect(() => assertStripeTestKey('sk_test_123')).not.toThrow();
    expect(() => assertStripeTestKey('')).not.toThrow();
  });
});

describe('Notificarea Stripe', () => {
  it('semnată corect, activează abonamentul o singură dată', async () => {
    expect((await sendWebhook(paidSession())).status).toBe(200);
    expect((await sendWebhook(paidSession())).status).toBe(200);
    const items = await Membership.find({ user: member._id });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ planName: '12 intrări', priceBani: 24000, entriesLeft: 12 });
  });

  it('cu semnătură greșită sau lipsă este refuzată', async () => {
    expect((await sendWebhook(paidSession(), { secret: 'whsec_altul' })).status).toBe(400);
    expect((await request(app).post('/api/memberships/webhook').send(paidSession())).status).toBe(400);
    expect(await Membership.countDocuments()).toBe(0);
  });

  it('pentru un cont dezactivat răspunde cu eroare, ca Stripe să încerce din nou după reactivare', async () => {
    await User.updateOne({ _id: member._id }, { active: false });
    expect((await sendWebhook(paidSession())).status).toBe(404);
    await User.updateOne({ _id: member._id }, { active: true });
    expect((await sendWebhook(paidSession())).status).toBe(200);
    expect(await Membership.countDocuments()).toBe(1);
  });

  it('neplătită nu activează nimic; confirmarea întârziată a plății, da', async () => {
    await sendWebhook(paidSession({ payment_status: 'unpaid' }));
    await sendWebhook(paidSession(), { type: 'checkout.session.expired' });
    expect(await Membership.countDocuments()).toBe(0);
    await sendWebhook(paidSession(), { type: 'checkout.session.async_payment_succeeded' });
    expect(await Membership.countDocuments()).toBe(1);
  });
});

describe('Întoarcerea de la plată', () => {
  it('simultan cu notificarea, rezultă un singur abonament', async () => {
    const responses = await Promise.all([confirm(member), sendWebhook(paidSession()), confirm(member)]);
    expect(responses.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(await Membership.countDocuments()).toBe(1);
  });

  it('refuză plata altui cont, plata nefinalizată și una inexistentă', async () => {
    expect((await confirm(await createUser())).status).toBe(403);
    sessions.retrieve.mockResolvedValue(paidSession({ payment_status: 'unpaid' }));
    expect((await confirm(member)).status).toBe(409);
    sessions.retrieve.mockRejectedValue(Object.assign(new Error('No such session'), { code: 'resource_missing' }));
    expect((await confirm(member)).status).toBe(404);
    expect((await confirm(member, '../alta-cale')).status).toBe(400);
    expect(await Membership.countDocuments()).toBe(0);
  });
});
