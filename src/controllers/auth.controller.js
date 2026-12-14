import * as authService from '../services/auth.service.js';
import { validateData } from '../utils/validate.js';
import { registerSchema, loginSchema } from '../utils/schemas.js';

export async function register(req, res) {
  const data = validateData(req.body, registerSchema);
  const result = await authService.register(data);
  res.status(201).json(result);
}

export async function login(req, res) {
  const data = validateData(req.body, loginSchema);
  const result = await authService.login(data);
  res.status(200).json(result);
}

export async function me(req, res) {
  res.status(200).json({ user: req.user });
}
