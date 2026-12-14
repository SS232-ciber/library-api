import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/HttpError.js';

export async function listAuthors({ skip, limit, page, search }) {
  const where = search ? { fullName: { contains: search, mode: 'insensitive' } } : {};
  const [items, total] = await prisma.$transaction([
    prisma.author.findMany({
      where,
      orderBy: { fullName: 'asc' },
      skip,
      take: limit,
      include: { _count: { select: { books: true } } },
    }),
    prisma.author.count({ where }),
  ]);
  return { data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function getAuthorById(id) {
  const author = await prisma.author.findUnique({
    where: { id },
    include: {
      books: {
        select: { id: true, title: true, isbn: true, publishedYear: true, genre: { select: { id: true, name: true } } },
        orderBy: { title: 'asc' },
      },
    },
  });
  if (!author) throw HttpError.notFound('Автор не найден');
  return author;
}

export function createAuthor(data) {
  return prisma.author.create({ data });
}

export async function updateAuthor(id, data) {
  await ensureExists(id);
  return prisma.author.update({ where: { id }, data });
}

export async function deleteAuthor(id) {
  await ensureExists(id);
  const booksCount = await prisma.book.count({ where: { authorId: id } });
  if (booksCount > 0) {
    throw HttpError.conflict(`Нельзя удалить автора: с ним связано книг - ${booksCount}`);
  }
  await prisma.author.delete({ where: { id } });
}

async function ensureExists(id) {
  const found = await prisma.author.findUnique({ where: { id }, select: { id: true } });
  if (!found) throw HttpError.notFound('Автор не найден');
}
