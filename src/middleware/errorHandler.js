import { Prisma } from '@prisma/client';
import { HttpError } from '../utils/HttpError.js';

// 404 для несуществующих маршрутов
export function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      status: 404,
      message: `Маршрут ${req.method} ${req.originalUrl} не найден`,
    },
  });
}

// Преобразует известные ошибки Prisma в HttpError
function mapPrismaError(err) {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002': {
        const target = err.meta?.target;
        const fields = Array.isArray(target) ? target.join(', ') : target;
        return HttpError.conflict(
          fields ? `Запись с таким значением уже существует (${fields})` : 'Запись с таким значением уже существует',
        );
      }
      case 'P2003':
        return HttpError.conflict('Операция нарушает связь с другими записями (внешний ключ)');
      case 'P2025':
        return HttpError.notFound('Запись не найдена');
      default:
        return null;
    }
  }
  if (err instanceof Prisma.PrismaClientValidationError) {
    return HttpError.badRequest('Некорректные данные для базы данных');
  }
  return null;
}

// общий обработчик ошибок, формат: { error: { status, message } }
export function errorHandler(err, req, res, next) {
  // Некорректный JSON в теле запроса (ошибка express.json())
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { status: 400, message: 'Некорректный JSON в теле запроса' } });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: { status: 413, message: 'Слишком большое тело запроса' } });
  }

  const httpError = err instanceof HttpError ? err : mapPrismaError(err);

  if (httpError) {
    const body = { status: httpError.status, message: httpError.message };
    if (httpError.details) body.details = httpError.details;
    return res.status(httpError.status).json({ error: body });
  }

  // Неожиданная ошибка - логируем на сервере, клиенту отдаём общий текст.
  console.error('[Unhandled error]', err);
  return res.status(500).json({ error: { status: 500, message: 'Внутренняя ошибка сервера' } });
}
