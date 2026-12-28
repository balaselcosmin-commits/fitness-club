import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as usersService from '../services/users.service.js';
import { listUsersQuery, updateUserSchema } from '../validators/admin.schemas.js';
import { idParams } from '../validators/common.js';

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

export default router;
