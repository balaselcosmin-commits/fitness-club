import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { getUserBookings } from '../services/booking.service.js';

const router = Router();

// GET /api/bookings/me - { upcoming, history }
router.get('/me', requireAuth, requireRole('member'), async (req, res) => {
  res.json({ success: true, data: await getUserBookings(req.user._id) });
});

export default router;
