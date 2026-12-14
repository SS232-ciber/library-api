import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/HttpError.js';

export function listGenres() {
  return prisma.genre.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { books: true } } },
  });
}

export async function getGenreById(id) {
  const genre = await prisma.genre.findUnique({
    where: { id },
    include: {
      books: {
        select: { id: true, title: true, isbn: true, author: { select: { id: true, fullName: true } } },
        orderBy: { title: 'asc' },
      },
    },
  });
  if (!genre) throw HttpError.notFound('Жанр не найден');
  return genre;
}

export async function createGenre(data) {
  await ensureNameFree(data.name);
  return prisma.genre.create({ data });
}

export async function updateGenre(id, data) {
  await ensureExists(id);
  if (data.name) await ensureNameFree(data.name, id);
  return prisma.genre.update({ where: { id }, data });
}

export async function deleteGenre(id) {
  await ensureExists(id);
  const booksCount = await prisma.book.count({ where: { genreId: id } });
  if (booksCount > 0) {
    throw HttpError.conflict(`Нельзя удалить жанр: с ним связано книг - ${booksCount}`);
  }
  await prisma.genre.delete({ where: { id } });
}

async function ensureExists(id) {
  const found = await prisma.genre.findUnique({ where: { id }, select: { id: true } });
  if (!found) throw HttpError.notFound('Жанр не найден');
}

async function ensureNameFree(name, exceptId) {
  const found = await prisma.genre.findFirst({
    where: { name: { equals: name, mode: 'insensitive' }, ...(exceptId ? { NOT: { id: exceptId } } : {}) },
    select: { id: true },
  });
  if (found) throw HttpError.conflict(`Жанр "${name}" уже существует`);
}
