import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { loginLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import * as authService from '../services/auth.service.js';
import { loginSchema, registerSchema } from '../validators/auth.schemas.js';

const router = Router();

// POST /api/auth/register - cont nou, mereu cu rolul membru
router.post('/register', validate({ body: registerSchema }), async (req, res) => {
  res.status(201).json({ success: true, data: await authService.register(req.valid.body) });
});

// POST /api/auth/login
router.post('/login', loginLimiter, validate({ body: loginSchema }), async (req, res) => {
  res.json({ success: true, data: await authService.login(req.valid.body) });
});

// GET /api/auth/me - utilizatorul curent; frontend-ul îl cere la reîncărcarea paginii
router.get('/me', requireAuth, (req, res) => {
  res.json({ success: true, data: req.user });
});

export default router;
