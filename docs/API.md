# Документация REST API - система управления библиотекой

Базовый URL: `http://localhost:3000/api`

## Общие правила

**Формат.** Все запросы и ответы - JSON. Для запросов с телом (POST, PATCH) обязателен заголовок `Content-Type: application/json`, иначе ответ `400`.

**Аутентификация.** Защищённые маршруты требуют заголовок:

```
Authorization: Bearer <JWT>
```

Токен выдают `POST /api/auth/register` и `POST /api/auth/login`. Срок жизни задаёт `JWT_EXPIRES_IN` (по умолчанию 1 час). В payload токена хранятся только `sub` (id пользователя) и `role`. При каждом запросе пользователь заново читается из БД, поэтому изменение роли применяется сразу.

**Роли и уровни доступа**

| Обозначение | Кто | Что может |
|---|---|---|
| guest | без токена | читать каталог: книги, авторы, жанры, экземпляры; регистрироваться и входить |
| user | токен с ролью `USER` | всё, что guest, плюс `GET /auth/me`, взять экземпляр, вернуть **свой** экземпляр, смотреть свои выдачи |
| admin | токен с ролью `ADMIN` | всё, что user, плюс CRUD авторов, жанров, книг и экземпляров, управление пользователями, возврат любого экземпляра |

**Безопасность данных**
- `passwordHash` не возвращается ни одним эндпоинтом.
- Публичная регистрация всегда создаёт роль `USER`. Поле `role` в теле регистрации даёт `400`.
- Идентичность берётся только из JWT (`req.user`). Поля `userId`, `borrowerId`, `createdById` в теле запроса не принимаются (`400 Поле "..." не допускается`).
- Неизвестные поля в теле запроса всегда отклоняются со статусом `400`.

**Формат ошибки** (одинаковый для всех ошибок):

```json
{
  "error": {
    "status": 400,
    "message": "Ошибка валидации",
    "details": [
      { "field": "email", "message": "Поле \"email\" должно быть корректным email" }
    ]
  }
}
```

`details` есть только у ошибок валидации.

**Коды ответов**

| Код | Когда |
|---|---|
| 200 OK | успешное чтение, изменение, удаление, вход |
| 201 Created | ресурс создан (регистрация, POST) |
| 400 Bad Request | неверный JSON, не тот Content-Type, ошибка валидации полей/типов, неверный id или query-параметр, лишние поля |
| 401 Unauthorized | нет токена, токен неверный или просрочен, неверный email/пароль |
| 403 Forbidden | роль не позволяет действие; попытка вернуть чужой экземпляр |
| 404 Not Found | ресурс или маршрут не найден |
| 409 Conflict | нарушение уникальности (email, ISBN, инвентарный номер, название жанра), удаление записи со связями, экземпляр уже выдан и т. п. |
| 500 Internal Server Error | непредвиденная ошибка сервера (например, БД недоступна) |

**Пагинация** (для списков, где указано): `?page=1&limit=20`. `page ≥ 1`, `1 ≤ limit ≤ 100`. Ответ содержит `meta`:

```json
"meta": { "page": 1, "limit": 20, "total": 6, "pages": 1 }
```

---

## Содержание

- [Служебное](#служебное): `GET /health`
- [Аутентификация](#аутентификация): register, login, me
- [Пользователи (admin)](#пользователи-admin)
- [Книги - основная сущность (полный CRUD)](#книги--основная-сущность)
- [Экземпляры](#экземпляры)
- [Авторы](#авторы)
- [Жанры](#жанры)
- [Сводная таблица](#сводная-таблица-эндпоинтов)

---

## Служебное

### GET /api/health

| | |
|---|---|
| Назначение | Проверка, что сервер работает |
| Доступ | guest |
| Параметры | нет |
| Заголовки | нет |

**Response 200**
```json
{ "status": "ok", "timestamp": "2026-12-13T01:24:06.834Z" }
```

---

## Аутентификация

### POST /api/auth/register

| | |
|---|---|
| Назначение | Регистрация нового пользователя. Роль всегда `USER`. Сразу возвращает JWT |
| Доступ | guest |
| Заголовки | `Content-Type: application/json` |
| Тело | `email` (string, email, обязательно), `name` (string, 2–100, обязательно), `password` (string, 8–72, обязательно) |

**Request**
```json
{
  "email": "ivan@example.kz",
  "name": "Иван Петров",
  "password": "Password1"
}
```

**Response 201**
```json
{
  "user": {
    "id": 3,
    "email": "ivan@example.kz",
    "name": "Иван Петров",
    "role": "USER",
    "createdAt": "2026-12-13T01:30:00.000Z",
    "updatedAt": "2026-12-13T01:30:00.000Z"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Ошибки**
- `400` - неверный JSON, не тот формат email, короткий пароль, неверные типы, лишние поля (например, `"role": "ADMIN"`)
- `409` - email уже зарегистрирован (сравнение без учёта регистра)

---

### POST /api/auth/login

| | |
|---|---|
| Назначение | Вход: проверка пароля (bcrypt) и выдача JWT |
| Доступ | guest |
| Заголовки | `Content-Type: application/json` |
| Тело | `email` (string, обязательно), `password` (string, обязательно) |

**Request**
```json
{ "email": "reader@library.local", "password": "Reader12345" }
```

**Response 200**
```json
{
  "user": {
    "id": 2,
    "email": "reader@library.local",
    "name": "Тестовый читатель",
    "role": "USER",
    "createdAt": "2026-12-13T01:24:06.834Z",
    "updatedAt": "2026-12-13T01:24:06.834Z"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Ошибки**
- `400` - нет полей или неверные типы
- `401` - `"Неверный email или пароль"`. Одно и то же сообщение для неизвестного email и неверного пароля. Время ответа в обоих случаях одинаковое: сравнение идёт с хешем-"пустышкой"

---

### GET /api/auth/me

| | |
|---|---|
| Назначение | Данные текущего пользователя по токену |
| Доступ | user, admin |
| Заголовки | `Authorization: Bearer <token>` |

**Response 200**
```json
{
  "user": {
    "id": 2,
    "email": "reader@library.local",
    "name": "Тестовый читатель",
    "role": "USER",
    "createdAt": "2026-12-13T01:24:06.834Z",
    "updatedAt": "2026-12-13T01:24:06.834Z"
  }
}
```

**Ошибки**
- `401` - нет заголовка, формат не `Bearer`, неверная подпись, токен просрочен, пользователь удалён

---

## Пользователи (admin)

Все маршруты требуют `Authorization: Bearer <token администратора>`.
Без токена ответ `401`, с токеном роли USER - `403`.

### GET /api/users

| | |
|---|---|
| Назначение | Список пользователей |
| Доступ | admin |
| Query | `page`, `limit` |

**Response 200**
```json
{
  "data": [
    { "id": 1, "email": "admin@library.local", "name": "Главный библиотекарь", "role": "ADMIN", "createdAt": "...", "updatedAt": "..." },
    { "id": 2, "email": "reader@library.local", "name": "Тестовый читатель", "role": "USER", "createdAt": "...", "updatedAt": "..." }
  ],
  "meta": { "page": 1, "limit": 20, "total": 2, "pages": 1 }
}
```

**Ошибки:** `400` (неверная пагинация), `401`, `403`

---

### GET /api/users/:id

| | |
|---|---|
| Назначение | Пользователь по id и число его выдач и созданных книг |
| Доступ | admin |
| Параметры пути | `id` - целое > 0 |

**Response 200**
```json
{
  "id": 2,
  "email": "reader@library.local",
  "name": "Тестовый читатель",
  "role": "USER",
  "createdAt": "...",
  "updatedAt": "...",
  "_count": { "borrowedCopies": 1, "booksCreated": 0 }
}
```

**Ошибки:** `400` (id не число), `401`, `403`, `404`

---

### PATCH /api/users/:id/role

| | |
|---|---|
| Назначение | Изменение роли пользователя (единственный способ получить ADMIN) |
| Доступ | admin |
| Заголовки | `Authorization`, `Content-Type: application/json` |
| Тело | `role` - `"USER"` или `"ADMIN"` |

**Request**
```json
{ "role": "ADMIN" }
```

**Response 200**
```json
{ "id": 2, "email": "reader@library.local", "name": "Тестовый читатель", "role": "ADMIN", "createdAt": "...", "updatedAt": "..." }
```

**Ошибки:** `400` (неверная роль; администратор пытается понизить сам себя), `401`, `403`, `404`

---

## Книги - основная сущность

Полный CRUD. Связи: `Book -> Author` (authorId), `Book -> Genre` (genreId), `Book -> User` (createdById), `Book ← BookCopy`.

### GET /api/books

| | |
|---|---|
| Назначение | Список книг с автором, жанром и числом экземпляров (Prisma `include` + `_count`) |
| Доступ | guest |
| Query | `page`, `limit`, `search` (по названию или имени автора, без учёта регистра), `authorId`, `genreId`, `available` (`true` - только книги, у которых есть свободный экземпляр) |

Пример: `GET /api/books?search=толстой&available=true&page=1&limit=10`

**Response 200**
```json
{
  "data": [
    {
      "id": 5,
      "title": "1984",
      "isbn": "9785171012489",
      "publishedYear": 1949,
      "pages": 320,
      "description": null,
      "authorId": 4,
      "genreId": 4,
      "createdById": 1,
      "createdAt": "2026-12-13T01:24:06.919Z",
      "updatedAt": "2026-12-13T01:24:06.919Z",
      "author": { "id": 4, "fullName": "Джордж Оруэлл" },
      "genre": { "id": 4, "name": "Антиутопия" },
      "_count": { "copies": 3 }
    }
  ],
  "meta": { "page": 1, "limit": 1, "total": 6, "pages": 6 }
}
```

**Ошибки:** `400` - неверные `page`/`limit`/`authorId`/`genreId`/`available`

---

### GET /api/books/:id

| | |
|---|---|
| Назначение | Книга с автором, жанром, создателем и списком экземпляров |
| Доступ | guest |
| Параметры пути | `id` - целое > 0 |

**Response 200**
```json
{
  "id": 1,
  "title": "Война и мир",
  "isbn": "9785170906307",
  "publishedYear": 1869,
  "pages": 1300,
  "description": null,
  "authorId": 1,
  "genreId": 1,
  "createdById": 1,
  "createdAt": "2026-12-13T01:24:06.877Z",
  "updatedAt": "2026-12-13T01:24:06.877Z",
  "author": { "id": 1, "fullName": "Лев Толстой", "country": "Россия", "birthYear": 1828 },
  "genre": { "id": 1, "name": "Роман" },
  "createdBy": { "id": 1, "name": "Главный библиотекарь" },
  "copies": [
    { "id": 1, "inventoryNumber": "INV-00001", "status": "AVAILABLE", "location": "Зал 1, стеллаж 3", "dueDate": null },
    { "id": 2, "inventoryNumber": "INV-00002", "status": "AVAILABLE", "location": "Зал 1, стеллаж 4", "dueDate": null }
  ]
}
```

**Ошибки:** `400` (id не число), `404`

---

### GET /api/books/:id/copies

| | |
|---|---|
| Назначение | Чтение связанной сущности: экземпляры конкретной книги (Prisma `select` по связи) |
| Доступ | guest |
| Параметры пути | `id` книги |

**Response 200**
```json
{
  "id": 1,
  "title": "Война и мир",
  "copies": [
    { "id": 1, "inventoryNumber": "INV-00001", "status": "AVAILABLE", "location": "Зал 1, стеллаж 3", "dueDate": null },
    { "id": 2, "inventoryNumber": "INV-00002", "status": "BORROWED", "location": "Зал 1, стеллаж 4", "dueDate": "2026-12-27T01:30:00.000Z" }
  ]
}
```

**Ошибки:** `400`, `404`

---

### POST /api/books

| | |
|---|---|
| Назначение | Создание книги. `createdById` берётся из JWT |
| Доступ | admin |
| Заголовки | `Authorization`, `Content-Type: application/json` |

**Поля тела**

| Поле | Тип | Обяз. | Правила |
|---|---|---|---|
| title | string | да | 1–255 |
| isbn | string | да | ISBN-10 или ISBN-13, дефисы допускаются. Сохраняется без дефисов. Уникален |
| authorId | int | да | автор должен существовать |
| genreId | int | да | жанр должен существовать |
| publishedYear | int \| null | нет | 0 ... текущий год |
| pages | int \| null | нет | 1 ... 100000 |
| description | string \| null | нет | ≤ 5000 |

**Request**
```json
{
  "title": "Убийство в Восточном экспрессе",
  "isbn": "978-0-00-711931-8",
  "publishedYear": 1934,
  "pages": 256,
  "authorId": 6,
  "genreId": 5
}
```

**Response 201**
```json
{
  "id": 7,
  "title": "Убийство в Восточном экспрессе",
  "isbn": "9780007119318",
  "publishedYear": 1934,
  "pages": 256,
  "description": null,
  "authorId": 6,
  "genreId": 5,
  "createdById": 1,
  "createdAt": "...",
  "updatedAt": "...",
  "author": { "id": 6, "fullName": "Агата Кристи", "country": "Великобритания", "birthYear": 1890 },
  "genre": { "id": 5, "name": "Детектив" },
  "createdBy": { "id": 1, "name": "Главный библиотекарь" },
  "copies": []
}
```

**Ошибки**
- `400` - нет обязательных полей, неверные типы (`"pages": "256"`), неверный ISBN, лишние поля (например, `createdById`)
- `401` - нет токена; `403` - роль USER
- `404` - `authorId` или `genreId` не существует
- `409` - книга с таким ISBN уже есть

---

### PATCH /api/books/:id

| | |
|---|---|
| Назначение | Частичное обновление книги |
| Доступ | admin |
| Заголовки | `Authorization`, `Content-Type: application/json` |
| Тело | любые поля из POST (минимум одно), правила те же |

**Request**
```json
{ "pages": 300, "description": "Классический детектив об Эркюле Пуаро" }
```

**Response 200** - обновлённая книга в том же формате, что `GET /api/books/:id`.

**Ошибки:** `400` (пустое тело, неверные типы, лишние поля), `401`, `403`, `404` (книга, автор или жанр не найдены), `409` (ISBN занят)

---

### DELETE /api/books/:id

| | |
|---|---|
| Назначение | Удаление книги. Её экземпляры удаляются каскадно |
| Доступ | admin |
| Заголовки | `Authorization` |

**Response 200**
```json
{ "message": "Книга удалена" }
```

**Ошибки:** `400`, `401`, `403`, `404`, `409` (хотя бы один экземпляр сейчас выдан)

---

## Экземпляры

Экземпляр (`BookCopy`) - физическая копия книги с уникальным инвентарным номером.
Статусы: `AVAILABLE`, `BORROWED`, `LOST`, `WRITTEN_OFF`.

Кто взял экземпляр, видит только администратор (поле `borrower`). Гость и user получают поле `borrowedByMe` (только с токеном) без данных о других читателях.

### GET /api/copies

| | |
|---|---|
| Назначение | Список экземпляров с краткими данными книги |
| Доступ | guest (с токеном admin дополнительно виден `borrower`) |
| Заголовки | `Authorization` - необязательно |
| Query | `page`, `limit`, `status`, `bookId` |

**Response 200**
```json
{
  "data": [
    {
      "id": 1,
      "inventoryNumber": "INV-00001",
      "status": "AVAILABLE",
      "location": "Зал 1, стеллаж 3",
      "bookId": 1,
      "borrowedAt": null,
      "dueDate": null,
      "createdAt": "...",
      "updatedAt": "...",
      "book": { "id": 1, "title": "Война и мир", "isbn": "9785170906307", "author": { "id": 1, "fullName": "Лев Толстой" } }
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 13, "pages": 1 }
}
```

**Ошибки:** `400` (неверный `status`, `bookId`, пагинация), `401` (передан недействительный токен)

---

### GET /api/copies/:id

| | |
|---|---|
| Назначение | Экземпляр по id |
| Доступ | guest (admin видит `borrower`) |

**Response 200 (запрос администратора)**
```json
{
  "id": 14,
  "inventoryNumber": "T-0001",
  "status": "BORROWED",
  "location": "Зал 2",
  "bookId": 7,
  "borrowerId": 2,
  "borrowedAt": "2026-12-13T01:30:00.000Z",
  "dueDate": "2026-12-27T01:30:00.000Z",
  "createdAt": "...",
  "updatedAt": "...",
  "book": { "id": 7, "title": "Убийство в Восточном экспрессе", "isbn": "9780007119318", "author": { "id": 6, "fullName": "Агата Кристи" } },
  "borrower": { "id": 2, "name": "Тестовый читатель" }
}
```

**Ошибки:** `400`, `401` (недействительный токен), `404`

---

### GET /api/copies/my

| | |
|---|---|
| Назначение | Экземпляры, которые взял текущий пользователь |
| Доступ | user, admin |
| Заголовки | `Authorization` |

**Response 200**
```json
{
  "data": [
    {
      "id": 14,
      "inventoryNumber": "T-0001",
      "status": "BORROWED",
      "borrowedAt": "2026-12-13T01:30:00.000Z",
      "dueDate": "2026-12-27T01:30:00.000Z",
      "book": { "id": 7, "title": "Убийство в Восточном экспрессе", "isbn": "9780007119318", "author": { "id": 6, "fullName": "Агата Кристи" } }
    }
  ]
}
```

**Ошибки:** `401`

---

### POST /api/copies

| | |
|---|---|
| Назначение | Добавить экземпляр книги |
| Доступ | admin |
| Тело | `inventoryNumber` (string, 1–50, уникален, обязательно), `bookId` (int, обязательно), `location` (string \| null) |

**Request**
```json
{ "inventoryNumber": "INV-00100", "bookId": 1, "location": "Зал 2, стеллаж 1" }
```

**Response 201**
```json
{
  "id": 15,
  "inventoryNumber": "INV-00100",
  "status": "AVAILABLE",
  "location": "Зал 2, стеллаж 1",
  "bookId": 1,
  "borrowerId": null,
  "borrowedAt": null,
  "dueDate": null,
  "createdAt": "...",
  "updatedAt": "...",
  "book": { "id": 1, "title": "Война и мир", "isbn": "9785170906307", "author": { "id": 1, "fullName": "Лев Толстой" } }
}
```

**Ошибки:** `400`, `401`, `403`, `404` (книга не найдена), `409` (инвентарный номер занят)

---

### PATCH /api/copies/:id

| | |
|---|---|
| Назначение | Изменить номер, место или статус экземпляра |
| Доступ | admin |
| Тело | `inventoryNumber`, `location`, `status` (`AVAILABLE` \| `LOST` \| `WRITTEN_OFF`) - минимум одно |

Статус `BORROWED` вручную поставить нельзя: выдача идёт только через `/borrow`, чтобы у выданного экземпляра всегда был заёмщик.

**Request**
```json
{ "status": "LOST" }
```

**Response 200** - экземпляр с `book` и `borrower`.

**Ошибки:** `400` (в том числе `"status": "BORROWED"`), `401`, `403`, `404`, `409` (номер занят; смена статуса у выданного экземпляра)

---

### DELETE /api/copies/:id

| | |
|---|---|
| Доступ | admin |

**Response 200**
```json
{ "message": "Экземпляр удалён" }
```

**Ошибки:** `400`, `401`, `403`, `404`, `409` (экземпляр выдан)

---

### POST /api/copies/:id/borrow

| | |
|---|---|
| Назначение | Взять экземпляр. Заёмщик - текущий пользователь из JWT |
| Доступ | user, admin |
| Заголовки | `Authorization`; `Content-Type: application/json`, если есть тело |
| Тело (необязательно) | `days` - срок в днях, 1–60, по умолчанию 14 |

**Request** (тело можно не передавать)
```json
{ "days": 7 }
```

**Response 200**
```json
{
  "id": 14,
  "inventoryNumber": "T-0001",
  "status": "BORROWED",
  "location": "Зал 2",
  "bookId": 7,
  "borrowedAt": "2026-12-13T01:30:00.000Z",
  "dueDate": "2026-12-20T01:30:00.000Z",
  "createdAt": "...",
  "updatedAt": "...",
  "book": { "id": 7, "title": "Убийство в Восточном экспрессе", "isbn": "9780007119318", "author": { "id": 6, "fullName": "Агата Кристи" } },
  "borrowedByMe": true
}
```

**Ошибки**
- `400` - неверный `days`; попытка передать `userId`/`borrowerId`
- `401` - нет токена
- `404` - экземпляр не найден
- `409` - экземпляр не в статусе `AVAILABLE`, или у пользователя уже 5 книг

---

### POST /api/copies/:id/return

| | |
|---|---|
| Назначение | Вернуть экземпляр |
| Доступ | взявший экземпляр пользователь или admin |
| Заголовки | `Authorization` |
| Тело | нет |

**Response 200** - экземпляр со статусом `AVAILABLE`, `borrowedAt` и `dueDate` равны `null`.

**Ошибки:** `401`, `403` (экземпляр взял другой пользователь), `404`, `409` (экземпляр не выдан)

---

## Авторы

### GET /api/authors

| | |
|---|---|
| Доступ | guest |
| Query | `page`, `limit`, `search` (по имени) |

**Response 200**
```json
{
  "data": [
    { "id": 3, "fullName": "Абай Кунанбаев", "birthYear": 1845, "country": "Казахстан", "bio": null, "createdAt": "...", "updatedAt": "...", "_count": { "books": 1 } }
  ],
  "meta": { "page": 1, "limit": 20, "total": 5, "pages": 1 }
}
```

**Ошибки:** `400`

### GET /api/authors/:id

| | |
|---|---|
| Назначение | Автор и список его книг (Prisma `include` -> `books` -> `genre`) |
| Доступ | guest |

**Response 200**
```json
{
  "id": 1,
  "fullName": "Лев Толстой",
  "birthYear": 1828,
  "country": "Россия",
  "bio": null,
  "createdAt": "...",
  "updatedAt": "...",
  "books": [
    { "id": 2, "title": "Анна Каренина", "isbn": "9785170878185", "publishedYear": 1877, "genre": { "id": 1, "name": "Роман" } },
    { "id": 1, "title": "Война и мир", "isbn": "9785170906307", "publishedYear": 1869, "genre": { "id": 1, "name": "Роман" } }
  ]
}
```

**Ошибки:** `400`, `404`

### POST /api/authors

| | |
|---|---|
| Доступ | admin |
| Тело | `fullName` (string 2–200, обязательно), `birthYear` (int \| null), `country` (string \| null), `bio` (string \| null) |

**Request**
```json
{ "fullName": "Агата Кристи", "birthYear": 1890, "country": "Великобритания" }
```

**Response 201**
```json
{ "id": 6, "fullName": "Агата Кристи", "birthYear": 1890, "country": "Великобритания", "bio": null, "createdAt": "...", "updatedAt": "..." }
```

**Ошибки:** `400`, `401`, `403`

### PATCH /api/authors/:id

| | |
|---|---|
| Доступ | admin |
| Тело | любые поля из POST, минимум одно |

**Request**
```json
{ "bio": "Королева детектива" }
```

**Response 200** - обновлённый автор.
**Ошибки:** `400`, `401`, `403`, `404`

### DELETE /api/authors/:id

| | |
|---|---|
| Доступ | admin |

**Response 200**
```json
{ "message": "Автор удалён" }
```

**Ошибки:** `400`, `401`, `403`, `404`, `409` (у автора есть книги)

---

## Жанры

### GET /api/genres

| | |
|---|---|
| Доступ | guest |

**Response 200**
```json
{
  "data": [
    { "id": 4, "name": "Антиутопия", "description": "Произведения о нежелательном будущем", "createdAt": "...", "updatedAt": "...", "_count": { "books": 1 } }
  ]
}
```

### GET /api/genres/:id

| | |
|---|---|
| Назначение | Жанр и его книги с авторами |
| Доступ | guest |

**Response 200**
```json
{
  "id": 1,
  "name": "Роман",
  "description": "Крупное повествовательное произведение",
  "createdAt": "...",
  "updatedAt": "...",
  "books": [
    { "id": 2, "title": "Анна Каренина", "isbn": "9785170878185", "author": { "id": 1, "fullName": "Лев Толстой" } }
  ]
}
```

**Ошибки:** `400`, `404`

### POST /api/genres

| | |
|---|---|
| Доступ | admin |
| Тело | `name` (string 2–100, уникально без учёта регистра, обязательно), `description` (string \| null) |

**Request**
```json
{ "name": "Детектив", "description": "Расследование преступлений" }
```

**Response 201**
```json
{ "id": 5, "name": "Детектив", "description": "Расследование преступлений", "createdAt": "...", "updatedAt": "..." }
```

**Ошибки:** `400`, `401`, `403`, `409` (жанр уже существует)

### PATCH /api/genres/:id

| | |
|---|---|
| Доступ | admin |
| Тело | `name` и/или `description` |

**Response 200** - обновлённый жанр.
**Ошибки:** `400`, `401`, `403`, `404`, `409`

### DELETE /api/genres/:id

| | |
|---|---|
| Доступ | admin |

**Response 200**
```json
{ "message": "Жанр удалён" }
```

**Ошибки:** `400`, `401`, `403`, `404`, `409` (в жанре есть книги)

---

## Сводная таблица эндпоинтов

| Метод | URL | Доступ | Успех |
|---|---|---|---|
| GET | /api/health | guest | 200 |
| POST | /api/auth/register | guest | 201 |
| POST | /api/auth/login | guest | 200 |
| GET | /api/auth/me | user, admin | 200 |
| GET | /api/users | admin | 200 |
| GET | /api/users/:id | admin | 200 |
| PATCH | /api/users/:id/role | admin | 200 |
| GET | /api/books | guest | 200 |
| GET | /api/books/:id | guest | 200 |
| GET | /api/books/:id/copies | guest | 200 |
| POST | /api/books | admin | 201 |
| PATCH | /api/books/:id | admin | 200 |
| DELETE | /api/books/:id | admin | 200 |
| GET | /api/copies | guest | 200 |
| GET | /api/copies/my | user, admin | 200 |
| GET | /api/copies/:id | guest | 200 |
| POST | /api/copies | admin | 201 |
| PATCH | /api/copies/:id | admin | 200 |
| DELETE | /api/copies/:id | admin | 200 |
| POST | /api/copies/:id/borrow | user, admin | 200 |
| POST | /api/copies/:id/return | владелец, admin | 200 |
| GET | /api/authors | guest | 200 |
| GET | /api/authors/:id | guest | 200 |
| POST | /api/authors | admin | 201 |
| PATCH | /api/authors/:id | admin | 200 |
| DELETE | /api/authors/:id | admin | 200 |
| GET | /api/genres | guest | 200 |
| GET | /api/genres/:id | guest | 200 |
| POST | /api/genres | admin | 201 |
| PATCH | /api/genres/:id | admin | 200 |
| DELETE | /api/genres/:id | admin | 200 |
