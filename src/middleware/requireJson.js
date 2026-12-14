import { HttpError } from '../utils/HttpError.js';

// Для запросов с телом (POST, PUT, PATCH) требуем Content-Type: application/json
export function requireJson(req, res, next) {
  const methodsWithBody = ['POST', 'PUT', 'PATCH'];
  const hasBody = Number(req.headers['content-length'] || 0) > 0 || req.headers['transfer-encoding'];

  if (methodsWithBody.includes(req.method) && hasBody && !req.is('application/json')) {
    throw HttpError.badRequest('Тело запроса должно быть в формате JSON (Content-Type: application/json)');
  }
  next();
}
