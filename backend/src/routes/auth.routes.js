import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { loginLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import * as authService from '../services/auth.service.js';
import { signCheckinToken } from '../utils/token.js';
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

// GET /api/auth/qr - codul de acces în club, valabil 5 minute; frontend-ul îl desenează ca QR
router.get('/qr', requireAuth, requireRole('member'), (req, res) => {
  res.json({ success: true, data: { token: signCheckinToken(req.user._id) } });
});

export default router;
