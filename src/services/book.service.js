import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/HttpError.js';
import { shortUserSelect } from '../utils/publicUser.js';

// что подтягиваем вместе с книгой
const bookListInclude = {
  author: { select: { id: true, fullName: true } },
  genre: { select: { id: true, name: true } },
  _count: { select: { copies: true } },
};

const bookDetailsInclude = {
  author: { select: { id: true, fullName: true, country: true, birthYear: true } },
  genre: { select: { id: true, name: true } },
  createdBy: { select: shortUserSelect },
  copies: {
    select: { id: true, inventoryNumber: true, status: true, location: true, dueDate: true },
    orderBy: { inventoryNumber: 'asc' },
  },
};

function normalizeIsbn(isbn) {
  return isbn.replace(/-/g, '').toUpperCase();
}

async function ensureAuthorAndGenre({ authorId, genreId }) {
  if (authorId !== undefined) {
    const author = await prisma.author.findUnique({ where: { id: authorId }, select: { id: true } });
    if (!author) throw HttpError.notFound(`Автор с id=${authorId} не найден`);
  }
  if (genreId !== undefined) {
    const genre = await prisma.genre.findUnique({ where: { id: genreId }, select: { id: true } });
    if (!genre) throw HttpError.notFound(`Жанр с id=${genreId} не найден`);
  }
}

async function ensureIsbnFree(isbn, exceptId) {
  const found = await prisma.book.findUnique({ where: { isbn }, select: { id: true } });
  if (found && found.id !== exceptId) {
    throw HttpError.conflict(`Книга с ISBN ${isbn} уже существует`);
  }
}

export async function listBooks({ skip, limit, page, search, authorId, genreId, available }) {
  const where = {};
  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { author: { fullName: { contains: search, mode: 'insensitive' } } },
    ];
  }
  if (authorId) where.authorId = authorId;
  if (genreId) where.genreId = genreId;
  if (available) where.copies = { some: { status: 'AVAILABLE' } };

  const [items, total] = await prisma.$transaction([
    prisma.book.findMany({ where, include: bookListInclude, orderBy: { title: 'asc' }, skip, take: limit }),
    prisma.book.count({ where }),
  ]);

  return { data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function getBookById(id) {
  const book = await prisma.book.findUnique({ where: { id }, include: bookDetailsInclude });
  if (!book) throw HttpError.notFound('Книга не найдена');
  return book;
}

// Создание книги. createdById берётся из req.user (JWT), а не из тела запроса
export async function createBook(data, currentUser) {
  const isbn = normalizeIsbn(data.isbn);
  await ensureAuthorAndGenre(data);
  await ensureIsbnFree(isbn);

  return prisma.book.create({
    data: { ...data, isbn, createdById: currentUser.id },
    include: bookDetailsInclude,
  });
}

export async function updateBook(id, data) {
  const existing = await prisma.book.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw HttpError.notFound('Книга не найдена');

  const patch = { ...data };
  if (patch.isbn) {
    patch.isbn = normalizeIsbn(patch.isbn);
    await ensureIsbnFree(patch.isbn, id);
  }
  await ensureAuthorAndGenre(patch);

  return prisma.book.update({ where: { id }, data: patch, include: bookDetailsInclude });
}

// Удаление книги. Если какой-то экземпляр сейчас выдан - 409
export async function deleteBook(id) {
  const book = await prisma.book.findUnique({ where: { id }, select: { id: true } });
  if (!book) throw HttpError.notFound('Книга не найдена');

  const borrowed = await prisma.bookCopy.count({ where: { bookId: id, status: 'BORROWED' } });
  if (borrowed > 0) {
    throw HttpError.conflict(`Нельзя удалить книгу: выдано экземпляров - ${borrowed}`);
  }
  await prisma.book.delete({ where: { id } });
}

// экземпляры конкретной книги
export async function getCopiesOfBook(bookId) {
  const book = await prisma.book.findUnique({
    where: { id: bookId },
    select: {
      id: true,
      title: true,
      copies: {
        select: { id: true, inventoryNumber: true, status: true, location: true, dueDate: true },
        orderBy: { inventoryNumber: 'asc' },
      },
    },
  });
  if (!book) throw HttpError.notFound('Книга не найдена');
  return book;
}
