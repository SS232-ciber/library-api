import * as userService from '../services/user.service.js';
import { validateData, parseId, parsePagination } from '../utils/validate.js';
import { changeRoleSchema } from '../utils/schemas.js';

export async function list(req, res) {
  const pagination = parsePagination(req.query);
  res.json(await userService.listUsers(pagination));
}

export async function getById(req, res) {
  const id = parseId(req.params.id);
  res.json(await userService.getUserById(id));
}

export async function changeRole(req, res) {
  const id = parseId(req.params.id);
  const { role } = validateData(req.body, changeRoleSchema);
  res.json(await userService.changeRole(id, role, req.user));
}
