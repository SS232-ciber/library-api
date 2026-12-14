import { HttpError } from './HttpError.js';

// простой валидатор тела запроса
// лишние поля (которых нет в схеме) не пропускаем

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function checkField(name, value, rule) {
  if (value === null) {
    return rule.nullable ? null : `Поле "${name}" не может быть null`;
  }

  switch (rule.type) {
    case 'string':
    case 'email': {
      if (typeof value !== 'string') return `Поле "${name}" должно быть строкой`;
      const trimmed = value.trim();
      if (rule.min !== undefined && trimmed.length < rule.min) {
        return `Поле "${name}" должно содержать минимум ${rule.min} символ(ов)`;
      }
      if (rule.max !== undefined && trimmed.length > rule.max) {
        return `Поле "${name}" должно содержать не более ${rule.max} символов`;
      }
      if (rule.type === 'email' && !EMAIL_RE.test(trimmed)) {
        return `Поле "${name}" должно быть корректным email`;
      }
      if (rule.pattern && !rule.pattern.test(trimmed)) {
        return rule.patternMessage || `Поле "${name}" имеет неверный формат`;
      }
      return null;
    }
    case 'int': {
      if (typeof value !== 'number' || !Number.isInteger(value)) {
        return `Поле "${name}" должно быть целым числом`;
      }
      if (rule.min !== undefined && value < rule.min) {
        return `Поле "${name}" должно быть не меньше ${rule.min}`;
      }
      if (rule.max !== undefined && value > rule.max) {
        return `Поле "${name}" должно быть не больше ${rule.max}`;
      }
      return null;
    }
    case 'date': {
      if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
        return `Поле "${name}" должно быть датой в формате ISO 8601`;
      }
      return null;
    }
    case 'enum': {
      if (!rule.values.includes(value)) {
        return `Поле "${name}" должно быть одним из: ${rule.values.join(', ')}`;
      }
      return null;
    }
    default:
      return `Неизвестный тип правила для "${name}"`;
  }
}

// проверяет data по схеме, возвращает очищенные данные
export function validateData(data, schema, { partial = false } = {}) {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw HttpError.badRequest('Тело запроса должно быть JSON-объектом');
  }

  const errors = [];
  const result = {};

  for (const key of Object.keys(data)) {
    if (!Object.prototype.hasOwnProperty.call(schema, key)) {
      errors.push({ field: key, message: `Поле "${key}" не допускается` });
    }
  }

  for (const [name, rule] of Object.entries(schema)) {
    const present = Object.prototype.hasOwnProperty.call(data, name) && data[name] !== undefined;

    if (!present) {
      if (rule.required && !partial) {
        errors.push({ field: name, message: `Поле "${name}" обязательно` });
      }
      continue;
    }

    const message = checkField(name, data[name], rule);
    if (message) {
      errors.push({ field: name, message });
      continue;
    }

    let value = data[name];
    if (typeof value === 'string') {
      value = value.trim();
      if (rule.type === 'email') value = value.toLowerCase();
      if (rule.type === 'date') value = new Date(value);
    }
    result[name] = value;
  }

  if (partial && errors.length === 0 && Object.keys(result).length === 0) {
    errors.push({ field: null, message: 'Передайте хотя бы одно поле для обновления' });
  }

  if (errors.length > 0) {
    throw HttpError.badRequest('Ошибка валидации', errors);
  }

  return result;
}

// id из параметра url
export function parseId(raw, name = 'id') {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0 || String(id) !== String(raw)) {
    throw HttpError.badRequest(`Параметр "${name}" должен быть положительным целым числом`);
  }
  return id;
}

// пагинация ?page=&limit= 
export function parsePagination(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 20 : Number(query.limit);

  if (!Number.isInteger(page) || page < 1) {
    throw HttpError.badRequest('Параметр "page" должен быть целым числом >= 1');
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw HttpError.badRequest('Параметр "limit" должен быть целым числом от 1 до 100');
  }
  return { page, limit, skip: (page - 1) * limit };
}

// необязательный числовой фильтр из query
export function parseOptionalIntQuery(raw, name) {
  if (raw === undefined) return undefined;
  return parseId(raw, name);
}
