import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/HttpError.js';
import { verifyToken } from '../utils/jwt.js';
import { publicUserSelect } from '../utils/publicUser.js';

// достаём токен из заголовка Authorization: Bearer <token>
function extractToken(req) {
  const header = req.headers.authorization;
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw HttpError.unauthorized('Неверный формат заголовка Authorization. Ожидается: Bearer <token>');
  }
  return token;
}

// проверка токена, пользователь кладётся в req.user
export async function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    throw HttpError.unauthorized('Требуется аутентификация: передайте заголовок Authorization: Bearer <token>');
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw HttpError.unauthorized('Срок действия токена истёк. Выполните вход повторно');
    }
    throw HttpError.unauthorized('Недействительный токен');
  }

  const userId = Number(payload.sub);
  if (!Number.isInteger(userId)) {
    throw HttpError.unauthorized('Недействительный токен');
  }

  const user = await prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect });
  if (!user) {
    throw HttpError.unauthorized('Пользователь токена не найден');
  }

  req.user = user;
  next();
}

// для публичных маршрутов: токен необязателен, но если передан - проверяем
export async function optionalAuth(req, res, next) {
  if (!req.headers.authorization) return next();
  return requireAuth(req, res, next);
}

// проверка роли, использовать после requireAuth
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      throw HttpError.unauthorized();
    }
    if (!roles.includes(req.user.role)) {
      throw HttpError.forbidden(`Доступ разрешён только для ролей: ${roles.join(', ')}`);
    }
    next();
  };
}
