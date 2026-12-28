// Gestionarea claselor. Același router este montat la /api/trainer și /api/admin:
// serviciul verifică dacă utilizatorul are voie să lucreze cu clasa respectivă.
import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { checkIn } from '../services/checkin.service.js';
import * as classService from '../services/class.service.js';
import {
  attendanceSchema, checkinSchema, createClassSchema, listClassesQuery, updateClassSchema,
} from '../validators/class.schemas.js';
import { idParams } from '../validators/common.js';

const router = Router();

// GET /classes - antrenorul își vede doar clasele lui
router.get('/classes', validate({ query: listClassesQuery }), async (req, res) => {
  const query = req.user.role === 'admin' ? req.valid.query : { ...req.valid.query, trainer: req.user._id };
  res.json({ success: true, data: await classService.listClasses(query) });
});

router.post('/classes', validate({ body: createClassSchema }), async (req, res) => {
  res.status(201).json({ success: true, data: await classService.createClass(req.user, req.valid.body) });
});

router.patch('/classes/:id', validate({ params: idParams, body: updateClassSchema }), async (req, res) => {
  res.json({ success: true, data: await classService.updateClass(req.user, req.valid.params.id, req.valid.body) });
});

// DELETE anulează clasa, dar o păstrează în bază, ca membrii să vadă ce s-a întâmplat.
router.delete('/classes/:id', validate({ params: idParams }), async (req, res) => {
  res.json({ success: true, data: await classService.cancelClass(req.user, req.valid.params.id) });
});

router.get('/classes/:id/participants', validate({ params: idParams }), async (req, res) => {
  res.json({ success: true, data: await classService.getParticipants(req.user, req.valid.params.id) });
});

router.patch('/bookings/:id/attendance', validate({ params: idParams, body: attendanceSchema }), async (req, res) => {
  const { params, body } = req.valid;
  res.json({ success: true, data: await classService.setAttendance(req.user, params.id, body.attendance) });
});

// POST /checkin - { token }: codul QR scanat la intrare
router.post('/checkin', validate({ body: checkinSchema }), async (req, res) => {
  res.json({ success: true, data: await checkIn(req.valid.body.token) });
});

export default router;
