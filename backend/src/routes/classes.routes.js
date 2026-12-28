import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as bookingService from '../services/booking.service.js';
import * as classService from '../services/class.service.js';
import * as waitlistService from '../services/waitlist.service.js';
import { listClassesQuery } from '../validators/class.schemas.js';
import { idParams } from '../validators/common.js';

const router = Router();
const memberOnly = [requireAuth, requireRole('member'), validate({ params: idParams })];

// GET /api/classes?from=&to=&type=&trainer= - orarul public
router.get('/', validate({ query: listClassesQuery }), async (req, res) => {
  res.json({ success: true, data: await classService.listClasses(req.valid.query) });
});

// GET /api/classes/:id
router.get('/:id', validate({ params: idParams }), async (req, res) => {
  res.json({ success: true, data: await classService.getClass(req.valid.params.id) });
});

// POST /api/classes/:id/bookings - membrul autentificat rezervă un loc
router.post('/:id/bookings', memberOnly, async (req, res) => {
  res.status(201).json({ success: true, data: await bookingService.bookClass(req.user._id, req.valid.params.id) });
});

// DELETE /api/classes/:id/bookings - își anulează rezervarea; 200 pentru că răspunsul spune dacă anularea a fost târzie
router.delete('/:id/bookings', memberOnly, async (req, res) => {
  res.json({ success: true, data: await bookingService.cancelBooking(req.user._id, req.valid.params.id) });
});

// POST /api/classes/:id/waitlist - înscriere pe lista de așteptare a unei clase pline
router.post('/:id/waitlist', memberOnly, async (req, res) => {
  res.status(201).json({ success: true, data: await waitlistService.joinWaitlist(req.user._id, req.valid.params.id) });
});

// DELETE /api/classes/:id/waitlist - 204: nu avem nimic de trimis înapoi
router.delete('/:id/waitlist', memberOnly, async (req, res) => {
  await waitlistService.leaveWaitlist(req.user._id, req.valid.params.id);
  res.status(204).end();
});

export default router;
