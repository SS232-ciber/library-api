import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/HttpError.js';
import { shortUserSelect } from '../utils/publicUser.js';

const MAX_ACTIVE_LOANS = 5;
const DEFAULT_LOAN_DAYS = 14;

const bookShort = {
  select: { id: true, title: true, isbn: true, author: { select: { id: true, fullName: true } } },
};

// Для гостей и обычных пользователей не раскрываем, кто взял чужой экземпляр
function copyInclude(viewer) {
  const include = { book: bookShort };
  if (viewer?.role === 'ADMIN') include.borrower = { select: shortUserSelect };
  return include;
}

function hideBorrower(copy, viewer) {
  if (viewer?.role === 'ADMIN') return copy;
    const { borrowerId, ...rest } = copy;
  return { ...rest, borrowedByMe: viewer ? borrowerId === viewer.id : undefined };
}

export async function listCopies({ skip, limit, page, status, bookId }, viewer) {
  const where = {};
  if (status) where.status = status;
  if (bookId) where.bookId = bookId;

  const [items, total] = await prisma.$transaction([
    prisma.bookCopy.findMany({ where, include: copyInclude(viewer), orderBy: { id: 'asc' }, skip, take: limit }),
    prisma.bookCopy.count({ where }),
  ]);
  return {
    data: items.map((c) => hideBorrower(c, viewer)),
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

export async function getCopyById(id, viewer) {
  const copy = await prisma.bookCopy.findUnique({ where: { id }, include: copyInclude(viewer) });
  if (!copy) throw HttpError.notFound('Экземпляр не найден');
  return hideBorrower(copy, viewer);
}

export async function createCopy(data) {
  const book = await prisma.book.findUnique({ where: { id: data.bookId }, select: { id: true } });
  if (!book) throw HttpError.notFound(`Книга с id=${data.bookId} не найдена`);
  await ensureInventoryFree(data.inventoryNumber);

  return prisma.bookCopy.create({ data, include: { book: bookShort } });
}

export async function updateCopy(id, data) {
  const copy = await prisma.bookCopy.findUnique({ where: { id } });
  if (!copy) throw HttpError.notFound('Экземпляр не найден');

  if (data.inventoryNumber) await ensureInventoryFree(data.inventoryNumber, id);

  if (data.status && copy.status === 'BORROWED') {
    throw HttpError.conflict('Экземпляр сейчас выдан. Сначала оформите возврат (POST /api/copies/:id/return)');
  }

  return prisma.bookCopy.update({ where: { id }, data, include: { book: bookShort, borrower: { select: shortUserSelect } } });
}

export async function deleteCopy(id) {
  const copy = await prisma.bookCopy.findUnique({ where: { id }, select: { status: true } });
  if (!copy) throw HttpError.notFound('Экземпляр не найден');
  if (copy.status === 'BORROWED') {
    throw HttpError.conflict('Нельзя удалить выданный экземпляр');
  }
  await prisma.bookCopy.delete({ where: { id } });
}

// выдача книги текущему пользователю (id берём из токена)
export async function borrowCopy(id, currentUser, days = DEFAULT_LOAN_DAYS) {
  const copy = await prisma.bookCopy.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!copy) throw HttpError.notFound('Экземпляр не найден');
  if (copy.status !== 'AVAILABLE') {
    throw HttpError.conflict(`Экземпляр недоступен для выдачи (статус: ${copy.status})`);
  }

  const activeLoans = await prisma.bookCopy.count({ where: { borrowerId: currentUser.id } });
  if (activeLoans >= MAX_ACTIVE_LOANS) {
    throw HttpError.conflict(`Достигнут лимит одновременно взятых книг (${MAX_ACTIVE_LOANS})`);
  }

  const now = new Date();
  const dueDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  const result = await prisma.bookCopy.updateMany({
    where: { id, status: 'AVAILABLE' },
    data: { status: 'BORROWED', borrowerId: currentUser.id, borrowedAt: now, dueDate },
  });
  if (result.count === 0) {
    throw HttpError.conflict('Экземпляр только что был выдан другому читателю');
  }

  return getCopyById(id, currentUser);
}

// Возврат. Вернуть может только тот, кто взял (владелец), или администратор
export async function returnCopy(id, currentUser) {
  const copy = await prisma.bookCopy.findUnique({ where: { id }, select: { status: true, borrowerId: true } });
  if (!copy) throw HttpError.notFound('Экземпляр не найден');
  if (copy.status !== 'BORROWED') {
    throw HttpError.conflict('Экземпляр не числится выданным');
  }

  const isOwner = copy.borrowerId === currentUser.id;
  if (!isOwner && currentUser.role !== 'ADMIN') {
    throw HttpError.forbidden('Вернуть экземпляр может только взявший его читатель или администратор');
  }

  await prisma.bookCopy.update({
    where: { id },
    data: { status: 'AVAILABLE', borrowerId: null, borrowedAt: null, dueDate: null },
  });
  return getCopyById(id, currentUser);
}

// книги, которые взял текущий пользователь
export function listMyCopies(currentUser) {
  return prisma.bookCopy.findMany({
    where: { borrowerId: currentUser.id },
    select: {
      id: true,
      inventoryNumber: true,
      status: true,
      borrowedAt: true,
      dueDate: true,
      book: bookShort,
    },
    orderBy: { dueDate: 'asc' },
  });
}

async function ensureInventoryFree(inventoryNumber, exceptId) {
  const found = await prisma.bookCopy.findUnique({ where: { inventoryNumber }, select: { id: true } });
  if (found && found.id !== exceptId) {
    throw HttpError.conflict(`Экземпляр с инвентарным номером ${inventoryNumber} уже существует`);
  }
}
