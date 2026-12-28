import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as progressService from '../services/progress.service.js';
import { idParams } from '../validators/common.js';
import { progressSchema } from '../validators/progress.schemas.js';

const router = Router();

// Datele sunt personale: le vede și le modifică doar membrul, nu și antrenorul sau administratorul.
router.use(requireAuth, requireRole('member'));

router.get('/', async (req, res) => {
  res.json({ success: true, data: await progressService.listProgress(req.user._id) });
});

router.post('/', validate({ body: progressSchema }), async (req, res) => {
  res.status(201).json({ success: true, data: await progressService.addProgress(req.user._id, req.valid.body) });
});

router.delete('/:id', validate({ params: idParams }), async (req, res) => {
  await progressService.removeProgress(req.user._id, req.valid.params.id);
  res.status(204).end();
});

export default router;
