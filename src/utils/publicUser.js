// поля пользователя для ответа (без passwordHash)
export const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  createdAt: true,
  updatedAt: true,
};

// Короткая форма для вложенных объектов (createdBy, borrower).
export const shortUserSelect = {
  id: true,
  name: true,
};
