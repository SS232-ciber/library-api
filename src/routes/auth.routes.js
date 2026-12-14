import { Router } from 'express';
import * as ctrl from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/register', ctrl.register); // guest
router.post('/login', ctrl.login); // guest
router.get('/me', requireAuth, ctrl.me); // user, admin

export default router;
