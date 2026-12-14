import * as authorService from '../services/author.service.js';
import { validateData, parseId, parsePagination } from '../utils/validate.js';
import { authorSchema } from '../utils/schemas.js';

export async function list(req, res) {
  const pagination = parsePagination(req.query);
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;
  res.json(await authorService.listAuthors({ ...pagination, search }));
}

export async function getById(req, res) {
  res.json(await authorService.getAuthorById(parseId(req.params.id)));
}

export async function create(req, res) {
  const data = validateData(req.body, authorSchema);
  res.status(201).json(await authorService.createAuthor(data));
}

export async function update(req, res) {
  const id = parseId(req.params.id);
  const data = validateData(req.body, authorSchema, { partial: true });
  res.json(await authorService.updateAuthor(id, data));
}

export async function remove(req, res) {
  await authorService.deleteAuthor(parseId(req.params.id));
  res.json({ message: 'Автор удалён' });
}
