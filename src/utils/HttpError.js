// ошибка со статусом, её обрабатывает errorHandler
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    if (details) this.details = details;
  }

  static badRequest(message = 'Некорректный запрос', details) {
    return new HttpError(400, message, details);
  }

  static unauthorized(message = 'Требуется аутентификация') {
    return new HttpError(401, message);
  }

  static forbidden(message = 'Недостаточно прав') {
    return new HttpError(403, message);
  }

  static notFound(message = 'Ресурс не найден') {
    return new HttpError(404, message);
  }

  static conflict(message = 'Конфликт данных') {
    return new HttpError(409, message);
  }
}
