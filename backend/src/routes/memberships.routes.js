import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { getUserMemberships, listPlans } from '../services/membership.service.js';

const router = Router();

// GET /api/memberships - tipurile de abonament și prețurile (public)
router.get('/', async (req, res) => {
  res.json({ success: true, data: await listPlans() });
});

// GET /api/memberships/me - { current, items }
router.get('/me', requireAuth, requireRole('member'), async (req, res) => {
  res.json({ success: true, data: await getUserMemberships(req.user._id) });
});

export default router;
