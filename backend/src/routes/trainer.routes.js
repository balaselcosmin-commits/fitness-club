import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import classManagementRoutes from './classManagement.routes.js';

const router = Router();

router.use(requireAuth, requireRole('trainer'), classManagementRoutes);

export default router;
