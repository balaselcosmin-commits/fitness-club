import { Router } from 'express';
import { isDbConnected } from '../config/db.js';

const router = Router();

// GET /api/health - verifică dacă serverul și baza de date funcționează
router.get('/', (req, res) => {
  const connected = isDbConnected();
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      database: connected ? 'connected' : 'disconnected',
      time: new Date().toISOString(), // mereu în UTC
    },
  });
});

export default router;
