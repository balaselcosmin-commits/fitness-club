// Orarul săptămânal recurent. Montat la /api/admin/templates, după verificarea rolului de administrator.
import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import * as templateService from '../services/template.service.js';
import { idParams } from '../validators/common.js';
import { createTemplateSchema, updateTemplateSchema } from '../validators/template.schemas.js';

const router = Router();

router.get('/', async (req, res) => {
  res.json({ success: true, data: await templateService.listTemplates() });
});

router.post('/', validate({ body: createTemplateSchema }), async (req, res) => {
  res.status(201).json({ success: true, data: await templateService.createTemplate(req.valid.body) });
});

// POST /api/admin/templates/generate - clasele pentru următoarele 4 săptămâni; 200, pentru că poate să nu lipsească niciuna
router.post('/generate', async (req, res) => {
  res.json({ success: true, data: await templateService.generateSchedule() });
});

// PATCH /api/admin/templates/:id - orice câmp; active: false oprește generarea fără să șteargă șablonul
router.patch('/:id', validate({ params: idParams, body: updateTemplateSchema }), async (req, res) => {
  res.json({ success: true, data: await templateService.updateTemplate(req.valid.params.id, req.valid.body) });
});

router.delete('/:id', validate({ params: idParams }), async (req, res) => {
  await templateService.deleteTemplate(req.valid.params.id);
  res.status(204).end();
});

export default router;
