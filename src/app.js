import express from 'express';
import apiRoutes from './routes/index.js';
import { requireJson } from './middleware/requireJson.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

// настройка express
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(requireJson);
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
