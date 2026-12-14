import { Router } from 'express';
import * as ctrl from '../controllers/copy.controller.js';
import { requireAuth, requireRole, optionalAuth } from '../middleware/auth.js';

const router = Router();
const adminOnly = [requireAuth, requireRole('ADMIN')];

// /my должен быть объявлен раньше /:id
router.get('/my', requireAuth, ctrl.mine); // user, admin

router.get('/', optionalAuth, ctrl.list); // guest (admin видит заёмщика)
router.get('/:id', optionalAuth, ctrl.getById); // guest
router.post('/', adminOnly, ctrl.create);
router.patch('/:id', adminOnly, ctrl.update);
router.delete('/:id', adminOnly, ctrl.remove);

router.post('/:id/borrow', requireAuth, ctrl.borrow); // user, admin
router.post('/:id/return', requireAuth, ctrl.giveBack); // владелец или admin

export default router;
