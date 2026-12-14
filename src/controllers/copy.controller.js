import * as copyService from '../services/copy.service.js';
import { validateData, parseId, parsePagination, parseOptionalIntQuery } from '../utils/validate.js';
import { HttpError } from '../utils/HttpError.js';
import { copyCreateSchema, copyUpdateSchema, borrowSchema, COPY_STATUSES } from '../utils/schemas.js';

export async function list(req, res) {
  const pagination = parsePagination(req.query);
  const bookId = parseOptionalIntQuery(req.query.bookId, 'bookId');
  const { status } = req.query;
  if (status !== undefined && !COPY_STATUSES.includes(status)) {
    throw HttpError.badRequest(`Параметр "status" должен быть одним из: ${COPY_STATUSES.join(', ')}`);
  }
  res.json(await copyService.listCopies({ ...pagination, status, bookId }, req.user));
}

export async function getById(req, res) {
  res.json(await copyService.getCopyById(parseId(req.params.id), req.user));
}

export async function create(req, res) {
  const data = validateData(req.body, copyCreateSchema);
  res.status(201).json(await copyService.createCopy(data));
}

export async function update(req, res) {
  const id = parseId(req.params.id);
  const data = validateData(req.body, copyUpdateSchema, { partial: true });
  res.json(await copyService.updateCopy(id, data));
}

export async function remove(req, res) {
  await copyService.deleteCopy(parseId(req.params.id));
  res.json({ message: 'Экземпляр удалён' });
}

export async function borrow(req, res) {
  const id = parseId(req.params.id);
  const { days } = validateData(req.body ?? {}, borrowSchema);
  res.json(await copyService.borrowCopy(id, req.user, days));
}

export async function giveBack(req, res) {
  res.json(await copyService.returnCopy(parseId(req.params.id), req.user));
}

export async function mine(req, res) {
  res.json({ data: await copyService.listMyCopies(req.user) });
}
