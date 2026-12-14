import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/HttpError.js';
import { publicUserSelect } from '../utils/publicUser.js';

export async function listUsers({ skip, limit, page }) {
  const [items, total] = await prisma.$transaction([
    prisma.user.findMany({ select: publicUserSelect, orderBy: { id: 'asc' }, skip, take: limit }),
    prisma.user.count(),
  ]);
  return { data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function getUserById(id) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      ...publicUserSelect,
      _count: { select: { borrowedCopies: true, booksCreated: true } },
    },
  });
  if (!user) throw HttpError.notFound('Пользователь не найден');
  return user;
}

export async function changeRole(id, role, currentUser) {
  if (id === currentUser.id && role !== 'ADMIN') {
    throw HttpError.badRequest('Нельзя понизить роль самому себе');
  }
  const exists = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!exists) throw HttpError.notFound('Пользователь не найден');

  return prisma.user.update({ where: { id }, data: { role }, select: publicUserSelect });
}
