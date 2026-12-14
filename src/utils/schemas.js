// Схемы валидации тел запросов (используются с validateData)

const currentYear = new Date().getFullYear();

export const registerSchema = {
  email: { type: 'email', required: true, max: 255 },
  name: { type: 'string', required: true, min: 2, max: 100 },
  password: { type: 'string', required: true, min: 8, max: 72 },
};

export const loginSchema = {
  email: { type: 'email', required: true, max: 255 },
  password: { type: 'string', required: true, min: 1, max: 72 },
};

export const changeRoleSchema = {
  role: { type: 'enum', required: true, values: ['USER', 'ADMIN'] },
};

export const authorSchema = {
  fullName: { type: 'string', required: true, min: 2, max: 200 },
  birthYear: { type: 'int', min: 0, max: currentYear, nullable: true },
  country: { type: 'string', max: 100, nullable: true },
  bio: { type: 'string', max: 5000, nullable: true },
};

export const genreSchema = {
  name: { type: 'string', required: true, min: 2, max: 100 },
  description: { type: 'string', max: 1000, nullable: true },
};

export const bookSchema = {
  title: { type: 'string', required: true, min: 1, max: 255 },
  isbn: {
    type: 'string',
    required: true,
    pattern: /^(?:\d-?){9}[\dXx]$|^(?:\d-?){12}\d$/,
    patternMessage: 'Поле "isbn" должно быть ISBN-10 или ISBN-13 (цифры, допускаются дефисы)',
  },
  publishedYear: { type: 'int', min: 0, max: currentYear, nullable: true },
  pages: { type: 'int', min: 1, max: 100000, nullable: true },
  description: { type: 'string', max: 5000, nullable: true },
  authorId: { type: 'int', required: true, min: 1 },
  genreId: { type: 'int', required: true, min: 1 },
};

export const COPY_STATUSES = ['AVAILABLE', 'BORROWED', 'LOST', 'WRITTEN_OFF'];

export const copyCreateSchema = {
  inventoryNumber: { type: 'string', required: true, min: 1, max: 50 },
  location: { type: 'string', max: 100, nullable: true },
  bookId: { type: 'int', required: true, min: 1 },
};

// Администратор не может вручную ставить BORROWED: выдача - только через /borrow,
// чтобы у выданного экземпляра всегда был заполненный borrowerId.
export const copyUpdateSchema = {
  inventoryNumber: { type: 'string', min: 1, max: 50 },
  location: { type: 'string', max: 100, nullable: true },
  status: { type: 'enum', values: ['AVAILABLE', 'LOST', 'WRITTEN_OFF'] },
};

export const borrowSchema = {
  days: { type: 'int', min: 1, max: 60 },
};
