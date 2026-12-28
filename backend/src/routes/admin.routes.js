import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createMembership, getUserMemberships } from '../services/membership.service.js';
import { getStats } from '../services/stats.service.js';
import * as usersService from '../services/users.service.js';
import { createMembershipSchema, listUsersQuery, statsQuery, updateUserSchema } from '../validators/admin.schemas.js';
import { idParams } from '../validators/common.js';
import classManagementRoutes from './classManagement.routes.js';
import templatesRoutes from './templates.routes.js';

const router = Router();

// Verificarea este pusă o singură dată, pentru toate rutele de administrare, ca să nu poată fi uitată.
router.use(requireAuth, requireRole('admin'));

// GET /api/admin/users?role=&search=&page=&limit=
router.get('/users', validate({ query: listUsersQuery }), async (req, res) => {
  res.json({ success: true, data: await usersService.listUsers(req.valid.query) });
});

// PATCH /api/admin/users/:id - { role?, active? }
router.patch('/users/:id', validate({ params: idParams, body: updateUserSchema }), async (req, res) => {
  const user = await usersService.updateUser(req.user, req.valid.params.id, req.valid.body);
  res.json({ success: true, data: user });
});

// GET /api/admin/users/:id/memberships
router.get('/users/:id/memberships', validate({ params: idParams }), async (req, res) => {
  res.json({ success: true, data: await getUserMemberships(req.valid.params.id) });
});

// POST /api/admin/memberships - { user, plan }: abonament plătit la recepție
router.post('/memberships', validate({ body: createMembershipSchema }), async (req, res) => {
  const { user, plan } = req.valid.body;
  res.status(201).json({ success: true, data: await createMembership({ userId: user, planCode: plan }) });
});

// GET /api/admin/stats?days=30 - ocuparea claselor și cei mai activi membri
router.get('/stats', validate({ query: statsQuery }), async (req, res) => {
  res.json({ success: true, data: await getStats(req.valid.query) });
});

router.use('/templates', templatesRoutes);
router.use(classManagementRoutes);

export default router;
