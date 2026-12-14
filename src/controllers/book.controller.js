import * as bookService from '../services/book.service.js';
import { validateData, parseId, parsePagination, parseOptionalIntQuery } from '../utils/validate.js';
import { HttpError } from '../utils/HttpError.js';
import { bookSchema } from '../utils/schemas.js';

export async function list(req, res) {
  const pagination = parsePagination(req.query);
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;
  const authorId = parseOptionalIntQuery(req.query.authorId, 'authorId');
  const genreId = parseOptionalIntQuery(req.query.genreId, 'genreId');

  let available;
  if (req.query.available !== undefined) {
    if (!['true', 'false'].includes(req.query.available)) {
      throw HttpError.badRequest('Параметр "available" должен быть true или false');
    }
    available = req.query.available === 'true';
  }

  res.json(await bookService.listBooks({ ...pagination, search, authorId, genreId, available }));
}

export async function getById(req, res) {
  res.json(await bookService.getBookById(parseId(req.params.id)));
}

export async function create(req, res) {
  const data = validateData(req.body, bookSchema);
  res.status(201).json(await bookService.createBook(data, req.user));
}

export async function update(req, res) {
  const id = parseId(req.params.id);
  const data = validateData(req.body, bookSchema, { partial: true });
  res.json(await bookService.updateBook(id, data));
}

export async function remove(req, res) {
  await bookService.deleteBook(parseId(req.params.id));
  res.json({ message: 'Книга удалена' });
}

export async function copies(req, res) {
  res.json(await bookService.getCopiesOfBook(parseId(req.params.id)));
}
