import { Router } from 'express';
import * as ctrl from '../controllers/author.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
const adminOnly = [requireAuth, requireRole('ADMIN')];

router.get('/', ctrl.list); // guest
router.get('/:id', ctrl.getById); // guest
router.post('/', adminOnly, ctrl.create);
router.patch('/:id', adminOnly, ctrl.update);
router.delete('/:id', adminOnly, ctrl.remove);

export default router;
