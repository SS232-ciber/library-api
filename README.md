# Library API - REST API системы управления библиотекой

Серверное приложение для учёта **книг, авторов, жанров и экземпляров**. Есть регистрация и вход пользователей, JWT-аутентификация и разграничение прав по ролям: guest, user и admin.

**Стек:** Node.js (ES Modules) · Express 5 · Prisma ORM 6 · PostgreSQL · JWT (jsonwebtoken) · bcryptjs

- Полная документация эндпоинтов: [`docs/API.md`](docs/API.md)
- ER-диаграмма: [`docs/ER-diagram.md`](docs/ER-diagram.md) (Mermaid) и [`docs/er-diagram.svg`](docs/er-diagram.svg)
- Готовые запросы для проверки: [`requests.http`](requests.http)

![ER-диаграмма](docs/er-diagram.svg)

---

## Быстрый запуск в VS Code

Нужны установленные **Node.js** и **PostgreSQL** (см. [раздел 1](#1-установка-nodejs-и-postgresql)).

1. **File -> Open Folder...** -> выберите папку `library-api`.
2. VS Code предложит установить рекомендуемые расширения (*REST Client* и *Prisma*). Нажмите **Install**.
3. Откройте терминал: **Terminal -> New Terminal** (Ctrl + `) и выполните:
   ```powershell
   npm run setup
   ```
   Скрипт установит зависимости и спросит пароль PostgreSQL. Затем он сам создаст `.env` со случайным `JWT_SECRET`, базу `library_db`, таблицы и тестовые данные.
4. Нажмите **F5** и выберите "Запустить API". Сервер запустится по адресу `http://localhost:3000/api`.
5. Откройте `requests.http` и нажмите **Send Request** над любым запросом. Сначала выполните оба запроса входа: токены сохранятся автоматически.

Все команды также доступны через **Terminal -> Run Task...**: настройка, запуск, миграции, seed, Prisma Studio.

Конфигурация VS Code лежит в папке `.vscode/`:
- `launch.json` - запуск и отладка по F5 (можно ставить точки останова);
- `tasks.json` - задачи;
- `extensions.json` - рекомендуемые расширения;
- `settings.json` - настройки редактора.

---

## Содержание

1. [Возможности](#возможности)
2. [Модель данных](#модель-данных)
3. [Структура проекта](#структура-проекта)
4. [Установка Node.js и PostgreSQL](#1-установка-nodejs-и-postgresql)
5. [Установка проекта](#2-установка-проекта)
6. [Конфигурация .env](#3-конфигурация-env)
7. [Подготовка Prisma и базы данных](#4-подготовка-prisma-и-базы-данных)
8. [Запуск API](#5-запуск-api)
9. [Получение JWT](#6-получение-jwt)
10. [Тестирование CRUD](#7-тестирование-crud-основной-сущности-books)
11. [Проверка прав guest / user / admin](#8-проверка-прав-guest--user--admin)
12. [Обработка ошибок](#обработка-ошибок)
13. [Безопасность](#безопасность)
14. [Публикация на GitHub](#публикация-на-github)

---

## Возможности

- **CRUD книг** (основная сущность): список с пагинацией, поиском и фильтрами, получение по id, создание, частичное обновление (PATCH), удаление.
- **CRUD** авторов, жанров и экземпляров.
- **Связанные запросы Prisma** (`include` / `select` / `_count`). Книга возвращается вместе с автором, жанром, создателем и экземплярами. Автор - вместе со своими книгами и их жанрами. Отдельный маршрут `GET /api/books/:id/copies` читает связанную сущность.
- **Выдача и возврат экземпляров.** Читатель берёт книгу (`/borrow`) и возвращает её (`/return`). Заёмщик всегда определяется по JWT, а не по телу запроса.
- **Аутентификация:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`.
- **Авторизация:** middleware `requireAuth` и `requireRole('ADMIN')`. Права guest, user и admin разделены.
- **Валидация** полей и типов: неизвестные поля отклоняются.
- **Централизованная обработка ошибок** с корректными статусами 200, 201, 400, 401, 403, 404, 409 и 500.

## Модель данных

| Сущность | Таблица | Назначение |
|---|---|---|
| `User` | `users` | Пользователи: уникальный email, имя, роль (`USER`/`ADMIN`), хеш пароля |
| `Author` | `authors` | Авторы |
| `Genre` | `genres` | Жанры (название уникально) |
| `Book` | `books` | Книги - **основная сущность**. Внешние ключи: `author_id`, `genre_id`, `created_by_id` |
| `BookCopy` | `book_copies` | Физические экземпляры с инвентарным номером и статусом. Внешние ключи: `book_id`, `borrower_id` |

Связи: Author 1-N Book, Genre 1-N Book, Book 1-N BookCopy, User 1-N Book (создатель), User 1-N BookCopy (заёмщик). Схема описана в [`prisma/schema.prisma`](prisma/schema.prisma).

## Структура проекта

```
library-api/
├── .vscode/                   # запуск по F5, задачи, рекомендуемые расширения
├── scripts/
│   └── setup.js               # первичная настройка: npm run setup
├── prisma/
│   ├── schema.prisma          # модели и связи БД
│   └── seed.js                # начальные данные (admin, читатель, каталог)
├── src/
│   ├── config/
│   │   ├── env.js             # чтение и проверка переменных окружения
│   │   └── prisma.js          # единый экземпляр PrismaClient
│   ├── middleware/
│   │   ├── auth.js            # requireAuth, requireRole, optionalAuth
│   │   ├── requireJson.js     # проверка Content-Type: application/json
│   │   └── errorHandler.js    # 404 и централизованная обработка ошибок
│   ├── routes/                # маршруты и права доступа
│   ├── controllers/           # разбор запроса, валидация, ответ
│   ├── services/              # бизнес-логика и работа с Prisma
│   ├── utils/                 # HttpError, валидатор, схемы, JWT
│   ├── app.js                 # сборка Express-приложения
│   └── server.js              # точка входа
├── docs/
│   ├── API.md                 # документация всех эндпоинтов
│   ├── ER-diagram.md          # ER-диаграмма (Mermaid)
│   ├── er-diagram.svg         # ER-диаграмма (векторная картинка)
│   └── er-diagram.png         # ER-диаграмма (PNG)
├── requests.http              # примеры запросов (VS Code REST Client)
├── .env.example               # шаблон конфигурации (без секретов)
├── .gitignore
└── package.json
```

Путь запроса: **route** (URL и проверка прав) -> **controller** (валидация входа, HTTP-статус) -> **service** (логика, Prisma) -> **errorHandler** при ошибке.

---

## 1. Установка Node.js и PostgreSQL

### Node.js (версия 20 или новее)

- **Windows / macOS:** скачайте LTS-установщик с <https://nodejs.org> и установите.
- **Ubuntu / Debian:**
  ```bash
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt install -y nodejs
  ```

Проверка:
```bash
node -v   # v20.x или новее
npm -v
```

### PostgreSQL (версия 14 или новее)

- **Windows:** установщик с <https://www.postgresql.org/download/windows/>. Запомните пароль пользователя `postgres`, который зададите при установке. pgAdmin ставится вместе с ним.
- **macOS:** `brew install postgresql@16 && brew services start postgresql@16`
- **Ubuntu / Debian:**
  ```bash
  sudo apt install -y postgresql
  sudo systemctl start postgresql
  sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'ваш_пароль';"
  ```

Создайте базу данных:
```bash
psql -U postgres -c "CREATE DATABASE library_db;"
```
Можно и через pgAdmin: Databases -> Create -> Database -> `library_db`.

## 2. Установка проекта

```bash
git clone https://github.com/<ваш-логин>/library-api.git
cd library-api
npm install
```

## 3. Конфигурация .env

Скопируйте шаблон:
```bash
cp .env.example .env        # Windows (PowerShell): Copy-Item .env.example .env
```

Заполните `.env`:

| Переменная | Описание | Пример |
|---|---|---|
| `PORT` | порт сервера | `3000` |
| `DATABASE_URL` | подключение к PostgreSQL | `postgresql://postgres:ПАРОЛЬ@localhost:5432/library_db?schema=public` |
| `JWT_SECRET` | секрет подписи JWT, **не короче 32 символов** | случайная строка |
| `JWT_EXPIRES_IN` | срок жизни токена | `1h` |
| `BCRYPT_SALT_ROUNDS` | стоимость хеширования | `10` |
| `SEED_ADMIN_EMAIL` | email администратора для seed | `admin@library.local` |
| `SEED_ADMIN_PASSWORD` | пароль администратора для seed | свой пароль |
| `SEED_ADMIN_NAME` | имя администратора | `Главный библиотекарь` |

Сгенерировать надёжный `JWT_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

> `.env` указан в `.gitignore` и не попадает в репозиторий. В GitHub публикуется только `.env.example` без реальных значений.

Если `JWT_SECRET` или `DATABASE_URL` не заданы, сервер не запустится и покажет понятную ошибку.

## 4. Подготовка Prisma и базы данных

```bash
# 1. Создать таблицы по schema.prisma (появится папка prisma/migrations)
npx prisma migrate dev --name init

# 2. Сгенерировать Prisma Client (migrate dev обычно делает это сам)
npx prisma generate

# 3. Заполнить БД начальными данными
npx prisma db seed
```

После seed в базе будут:

| Роль | Email | Пароль |
|---|---|---|
| ADMIN | значение `SEED_ADMIN_EMAIL` | значение `SEED_ADMIN_PASSWORD` |
| USER | `reader@library.local` | `Reader12345` |

Также seed добавляет 4 жанра, 5 авторов, 6 книг и 13 экземпляров.

Полезные команды:
```bash
npx prisma studio          # веб-интерфейс для просмотра таблиц
npx prisma migrate reset   # удалить все данные, пересоздать схему и заново выполнить seed
```

> Папку `prisma/migrations`, созданную командой `migrate dev`, нужно закоммитить: она хранит историю схемы.

## 5. Запуск API

```bash
npm run dev     # режим разработки (перезапуск при изменениях)
# или
npm start
```

Ожидаемый вывод:
```
Подключение к PostgreSQL установлено
Library API запущен: http://localhost:3000/api
```

Проверка:
```bash
curl http://localhost:3000/api/health
# {"status":"ok","timestamp":"..."}
```

Тестировать удобно через **Postman**, **Insomnia**, **curl** или файл [`requests.http`](requests.http). Для последнего нужно расширение *REST Client* в VS Code: нажмите "Send Request" над нужным запросом.

> Примеры `curl` ниже написаны для bash (Linux, macOS, Git Bash). В Windows проще пользоваться Postman или `requests.http`.

## 6. Получение JWT

### Регистрация (роль всегда USER)
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"ivan@example.kz","name":"Иван Петров","password":"Password1"}'
```
Ответ `201`: `{ "user": {...,"role":"USER"}, "token": "eyJ..." }`

### Вход
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@library.local","password":"<SEED_ADMIN_PASSWORD>"}'
```
Ответ `200`: `{ "user": {...,"role":"ADMIN"}, "token": "eyJ..." }`

Сохраните токены в переменные оболочки:
```bash
ADMIN_TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@library.local","password":"<SEED_ADMIN_PASSWORD>"}' \
  | node -pe "JSON.parse(require('fs').readFileSync(0)).token")

USER_TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"reader@library.local","password":"Reader12345"}' \
  | node -pe "JSON.parse(require('fs').readFileSync(0)).token")
```

Токен передаётся в заголовке:
```
Authorization: Bearer <token>
```

В Postman: вкладка **Authorization** -> Type **Bearer Token** -> вставьте токен.

Проверка токена:
```bash
curl http://localhost:3000/api/auth/me -H "Authorization: Bearer $USER_TOKEN"
```

## 7. Тестирование CRUD основной сущности (books)

```bash
# READ - список (guest), с пагинацией, поиском и фильтром
curl "http://localhost:3000/api/books?page=1&limit=5"
curl "http://localhost:3000/api/books?search=толстой&available=true"

# READ - по id (с автором, жанром и экземплярами через include)
curl http://localhost:3000/api/books/1

# READ - связанная сущность: экземпляры книги
curl http://localhost:3000/api/books/1/copies

# CREATE (admin) -> 201
curl -X POST http://localhost:3000/api/books \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"Мастер и Маргарита","isbn":"978-5-17-090630-0","publishedYear":1967,"pages":480,"authorId":1,"genreId":1}'

# UPDATE (admin) -> 200
curl -X PATCH http://localhost:3000/api/books/7 \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"pages":512}'

# DELETE (admin) -> 200
curl -X DELETE http://localhost:3000/api/books/7 -H "Authorization: Bearer $ADMIN_TOKEN"

# Повторный GET -> 404
curl http://localhost:3000/api/books/7
```

Примеры ошибок:
```bash
# 400 - неверный тип поля
curl -X POST http://localhost:3000/api/books -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" -d '{"title":"X","isbn":"9785170906307","authorId":"1","genreId":1}'

# 409 - ISBN уже существует
curl -X POST http://localhost:3000/api/books -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" -d '{"title":"Дубль","isbn":"9785170906307","authorId":1,"genreId":1}'

# 404 - автор не найден
curl -X POST http://localhost:3000/api/books -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" -d '{"title":"X","isbn":"9780000000002","authorId":999,"genreId":1}'
```

## 8. Проверка прав guest / user / admin

| Действие | guest | user | admin |
|---|---|---|---|
| Читать книги, авторов, жанры, экземпляры | 200 | 200 | 200 |
| `GET /api/auth/me`, `GET /api/copies/my` | 401 | 200 | 200 |
| Взять экземпляр `POST /copies/:id/borrow` | 401 | 200 | 200 |
| Вернуть **свой** экземпляр | 401 | 200 | 200 |
| Вернуть **чужой** экземпляр | 401 | 403 | 200 |
| Создать / изменить / удалить книгу, автора, жанр, экземпляр | 401 | 403 | |
| Список пользователей, смена роли | 401 | 403 | 200 |
| Видеть, кто взял экземпляр | | | |

Сценарий проверки:

```bash
# guest: запись запрещена -> 401
curl -X POST http://localhost:3000/api/genres -H "Content-Type: application/json" -d '{"name":"Детектив"}'

# user: запись запрещена -> 403
curl -X POST http://localhost:3000/api/genres -H "Authorization: Bearer $USER_TOKEN" \
  -H "Content-Type: application/json" -d '{"name":"Детектив"}'

# admin: запись разрешена -> 201
curl -X POST http://localhost:3000/api/genres -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" -d '{"name":"Детектив"}'

# user: список пользователей -> 403;  admin -> 200
curl http://localhost:3000/api/users -H "Authorization: Bearer $USER_TOKEN"
curl http://localhost:3000/api/users -H "Authorization: Bearer $ADMIN_TOKEN"

# Регистрация не позволяет назначить себе ADMIN -> 400
curl -X POST http://localhost:3000/api/auth/register -H "Content-Type: application/json" \
  -d '{"email":"hacker@x.kz","name":"Hacker","password":"Password1","role":"ADMIN"}'

# user берёт экземпляр (заёмщик берётся из JWT) -> 200
curl -X POST http://localhost:3000/api/copies/1/borrow -H "Authorization: Bearer $USER_TOKEN"

# Подменить заёмщика нельзя -> 400 (поле borrowerId не допускается)
curl -X POST http://localhost:3000/api/copies/2/borrow -H "Authorization: Bearer $USER_TOKEN" \
  -H "Content-Type: application/json" -d '{"borrowerId":1}'

# Повторная выдача того же экземпляра -> 409
curl -X POST http://localhost:3000/api/copies/1/borrow -H "Authorization: Bearer $ADMIN_TOKEN"

# Мои книги
curl http://localhost:3000/api/copies/my -H "Authorization: Bearer $USER_TOKEN"

# Admin видит заёмщика, guest - нет
curl http://localhost:3000/api/copies/1 -H "Authorization: Bearer $ADMIN_TOKEN"
curl http://localhost:3000/api/copies/1

# Возврат
curl -X POST http://localhost:3000/api/copies/1/return -H "Authorization: Bearer $USER_TOKEN"

# Повысить пользователя до admin (только admin)
curl -X PATCH http://localhost:3000/api/users/2/role -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" -d '{"role":"ADMIN"}'
```

Роль читается из БД при каждом запросе. Поэтому после смены роли старый токен пользователя сразу получает новые права (или теряет их).

---

## Обработка ошибок

Все ошибки возвращаются в одном формате:
```json
{ "error": { "status": 404, "message": "Книга не найдена" } }
```
У ошибок валидации есть массив `details`:
```json
{
  "error": {
    "status": 400,
    "message": "Ошибка валидации",
    "details": [{ "field": "pages", "message": "Поле \"pages\" должно быть целым числом" }]
  }
}
```

| Статус | Причина |
|---|---|
| 400 | неверный JSON, не JSON Content-Type, ошибки полей и типов, лишние поля, неверный id или query |
| 401 | нет токена, токен неверный или просрочен, неверные email/пароль |
| 403 | недостаточно прав (роль), чужой ресурс |
| 404 | ресурс или маршрут не найден |
| 409 | дубликат (email, ISBN, инвентарный номер, жанр), удаление со связями, экземпляр уже выдан |
| 500 | непредвиденная ошибка. Подробности пишутся только в лог сервера и клиенту не отдаются |

Ошибки Prisma преобразуются автоматически: `P2002` -> 409, `P2003` -> 409, `P2025` -> 404.

## Безопасность

- Пароли хранятся только как bcrypt-хеш. При входе используется `bcrypt.compare` с одинаковым временем ответа для существующих и несуществующих email.
- `passwordHash` исключён из всех ответов через явный `select` (`publicUserSelect`).
- В JWT хранятся только `sub` (id) и `role`. Алгоритм `HS256` зафиксирован при проверке.
- Владелец ресурса (`createdById`, `borrowerId`) берётся только из `req.user`. Подставить чужой id через тело запроса нельзя: валидатор отклоняет любые неописанные поля.
- Публичная регистрация не принимает поле `role`. Повысить роль может только администратор.
- Секреты хранятся только в `.env`, который не публикуется. В коде секретов нет.
- Express не отдаёт заголовок `X-Powered-By`. Размер тела ограничен 100 КБ.

## Публикация на GitHub

```bash
git init
git add .
git status            # убедитесь, что .env и node_modules НЕ в списке
git commit -m "Library REST API: Express + Prisma + PostgreSQL + JWT"
git branch -M main
git remote add origin https://github.com/<ваш-логин>/library-api.git
git push -u origin main
```

В репозитории должны быть: исходники (`src/`, `prisma/`), `README.md`, `docs/` (документация API и ER-диаграмма), `.env.example`, `package.json`, `package-lock.json`, `prisma/migrations/`.
Не публикуются: `.env`, `node_modules/`, реальные пароли и токены.

## Скрипты npm

| Команда | Действие |
|---|---|
| `npm start` | запуск сервера |
| `npm run dev` | запуск с автоперезапуском (`node --watch`) |
| `npm run prisma:migrate` | `prisma migrate dev` |
| `npm run prisma:generate` | `prisma generate` |
| `npm run prisma:studio` | Prisma Studio |
| `npm run db:seed` | заполнение БД |
| `npm run db:reset` | сброс БД и повторный seed |
