// Aici se adună toate rutele de sub prefixul /api.
import { Router } from 'express';
import adminRoutes from './admin.routes.js';
import authRoutes from './auth.routes.js';
import bookingsRoutes from './bookings.routes.js';
import classesRoutes from './classes.routes.js';
import healthRoutes from './health.routes.js';
import membershipsRoutes from './memberships.routes.js';
import progressRoutes from './progress.routes.js';
import trainerRoutes from './trainer.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/classes', classesRoutes);
router.use('/bookings', bookingsRoutes);
router.use('/memberships', membershipsRoutes);
router.use('/progress', progressRoutes);
router.use('/trainer', trainerRoutes);
router.use('/admin', adminRoutes);

export default router;
