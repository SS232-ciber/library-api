import { Router } from 'express';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import authorRoutes from './author.routes.js';
import genreRoutes from './genre.routes.js';
import bookRoutes from './book.routes.js';
import copyRoutes from './copy.routes.js';

const router = Router();

router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/authors', authorRoutes);
router.use('/genres', genreRoutes);
router.use('/books', bookRoutes);
router.use('/copies', copyRoutes);

export default router;
