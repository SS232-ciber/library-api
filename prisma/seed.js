// Заполнение БД начальными данными
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const rounds = Number(process.env.BCRYPT_SALT_ROUNDS) || 10;

async function upsertUser({ email, name, password, role }) {
  const passwordHash = await bcrypt.hash(password, rounds);
  return prisma.user.upsert({
    where: { email },
    update: { role },
    create: { email, name, passwordHash, role },
  });
}

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    throw new Error('Задайте SEED_ADMIN_EMAIL и SEED_ADMIN_PASSWORD в .env');
  }

  const admin = await upsertUser({
    email: adminEmail.toLowerCase(),
    name: process.env.SEED_ADMIN_NAME || 'Администратор',
    password: adminPassword,
    role: 'ADMIN',
  });

  await upsertUser({ email: 'reader@library.local', name: 'Тестовый читатель', password: 'Reader12345', role: 'USER' });

  const genreNames = [
    ['Роман', 'Крупное повествовательное произведение'],
    ['Фантастика', 'Научная фантастика и фэнтези'],
    ['Поэзия', 'Стихотворные произведения'],
    ['Антиутопия', 'Произведения о нежелательном будущем'],
  ];
  const genres = {};
  for (const [name, description] of genreNames) {
    genres[name] = await prisma.genre.upsert({ where: { name }, update: {}, create: { name, description } });
  }

  const authorsData = [
    { fullName: 'Лев Толстой', birthYear: 1828, country: 'Россия' },
    { fullName: 'Фёдор Достоевский', birthYear: 1821, country: 'Россия' },
    { fullName: 'Абай Кунанбаев', birthYear: 1845, country: 'Казахстан' },
    { fullName: 'Джордж Оруэлл', birthYear: 1903, country: 'Великобритания' },
    { fullName: 'Станислав Лем', birthYear: 1921, country: 'Польша' },
  ];
  const authors = {};
  for (const data of authorsData) {
    const existing = await prisma.author.findFirst({ where: { fullName: data.fullName } });
    authors[data.fullName] = existing ?? (await prisma.author.create({ data }));
  }

  const booksData = [
    { title: 'Война и мир', isbn: '9785170906307', publishedYear: 1869, pages: 1300, author: 'Лев Толстой', genre: 'Роман', copies: 3 },
    { title: 'Анна Каренина', isbn: '9785170878185', publishedYear: 1877, pages: 864, author: 'Лев Толстой', genre: 'Роман', copies: 2 },
    { title: 'Преступление и наказание', isbn: '9785171183660', publishedYear: 1866, pages: 608, author: 'Фёдор Достоевский', genre: 'Роман', copies: 2 },
    { title: 'Слова назидания', isbn: '9786010341213', publishedYear: 1918, pages: 224, author: 'Абай Кунанбаев', genre: 'Поэзия', copies: 2 },
    { title: '1984', isbn: '9785171012489', publishedYear: 1949, pages: 320, author: 'Джордж Оруэлл', genre: 'Антиутопия', copies: 3 },
    { title: 'Солярис', isbn: '9785171056254', publishedYear: 1961, pages: 288, author: 'Станислав Лем', genre: 'Фантастика', copies: 1 },
  ];

  let inv = 1;
  for (const b of booksData) {
    const book = await prisma.book.upsert({
      where: { isbn: b.isbn },
      update: {},
      create: {
        title: b.title,
        isbn: b.isbn,
        publishedYear: b.publishedYear,
        pages: b.pages,
        authorId: authors[b.author].id,
        genreId: genres[b.genre].id,
        createdById: admin.id,
      },
    });
    for (let i = 0; i < b.copies; i += 1) {
      const inventoryNumber = `INV-${String(inv).padStart(5, '0')}`;
      inv += 1;
      await prisma.bookCopy.upsert({
        where: { inventoryNumber },
        update: {},
        create: { inventoryNumber, bookId: book.id, location: `Зал 1, стеллаж ${(inv % 5) + 1}` },
      });
    }
  }

  console.log('Seed выполнен');
  console.log(`  Администратор: ${adminEmail} (пароль из SEED_ADMIN_PASSWORD)`);
  console.log('  Читатель:      reader@library.local / Reader12345');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
