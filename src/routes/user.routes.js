import { Router } from 'express';
import * as ctrl from '../controllers/user.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Все маршруты управления пользователями - только для администратора.
router.use(requireAuth, requireRole('ADMIN'));

router.get('/', ctrl.list);
router.get('/:id', ctrl.getById);
router.patch('/:id/role', ctrl.changeRole);

export default router;
