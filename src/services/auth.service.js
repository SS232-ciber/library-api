import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';
import { config } from '../config/env.js';
import { HttpError } from '../utils/HttpError.js';
import { signToken } from '../utils/jwt.js';
import { publicUserSelect } from '../utils/publicUser.js';

// Хеш-"пустышка": сравниваем с ним, если пользователь не найден,
// чтобы время ответа не выдавало, существует ли email.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

// Регистрация. Роль ВСЕГДА USER - поле role из запроса не принимается
export async function register({ email, name, password }) {
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    throw HttpError.conflict('Пользователь с таким email уже зарегистрирован');
  }

  const passwordHash = await bcrypt.hash(password, config.bcryptSaltRounds);

  const user = await prisma.user.create({
    data: { email, name, passwordHash, role: 'USER' },
    select: publicUserSelect,
  });

  return { user, token: signToken(user) };
}

// Вход. Одинаковое сообщение для "нет такого email" и "неверный пароль"
export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });

  const hash = user ? user.passwordHash : DUMMY_HASH;
  const passwordOk = await bcrypt.compare(password, hash);

  if (!user || !passwordOk) {
    throw HttpError.unauthorized('Неверный email или пароль');
  }

  // Убираем passwordHash из объекта перед возвратом
    const { passwordHash, ...publicUser } = user;
  return { user: publicUser, token: signToken(user) };
}
