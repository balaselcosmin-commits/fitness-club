import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { getUserMemberships, listPlans } from '../services/membership.service.js';
import { confirmCheckout, createCheckout } from '../services/payment.service.js';
import { checkoutSchema, confirmSchema } from '../validators/payment.schemas.js';

const router = Router();

// GET /api/memberships - tipurile de abonament și prețurile (public)
router.get('/', async (req, res) => {
  res.json({ success: true, data: await listPlans() });
});

// GET /api/memberships/me - { current, items }
router.get('/me', requireAuth, requireRole('member'), async (req, res) => {
  res.json({ success: true, data: await getUserMemberships(req.user._id) });
});

// POST /api/memberships/checkout - { plan }: creează pagina de plată Stripe și întoarce adresa ei
router.post('/checkout', requireAuth, requireRole('member'), validate({ body: checkoutSchema }), async (req, res) => {
  res.status(201).json({ success: true, data: await createCheckout(req.user, req.valid.body.plan) });
});

// POST /api/memberships/confirm - { sessionId }: apelată la întoarcerea de pe pagina Stripe
router.post('/confirm', requireAuth, requireRole('member'), validate({ body: confirmSchema }), async (req, res) => {
  res.json({ success: true, data: await confirmCheckout(req.user, req.valid.body.sessionId) });
});

export default router;
