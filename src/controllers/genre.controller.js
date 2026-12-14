import * as genreService from '../services/genre.service.js';
import { validateData, parseId } from '../utils/validate.js';
import { genreSchema } from '../utils/schemas.js';

export async function list(req, res) {
  res.json({ data: await genreService.listGenres() });
}

export async function getById(req, res) {
  res.json(await genreService.getGenreById(parseId(req.params.id)));
}

export async function create(req, res) {
  const data = validateData(req.body, genreSchema);
  res.status(201).json(await genreService.createGenre(data));
}

export async function update(req, res) {
  const id = parseId(req.params.id);
  const data = validateData(req.body, genreSchema, { partial: true });
  res.json(await genreService.updateGenre(id, data));
}

export async function remove(req, res) {
  await genreService.deleteGenre(parseId(req.params.id));
  res.json({ message: 'Жанр удалён' });
}
