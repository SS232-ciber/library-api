# ER-диаграмма базы данных

Источник истины - `prisma/schema.prisma`. Диаграмма ниже в формате Mermaid, GitHub отображает её автоматически.
Та же схема в виде картинки: [`er-diagram.svg`](./er-diagram.svg) и [`er-diagram.png`](./er-diagram.png).

```mermaid
erDiagram
    users ||--o{ books : "создал (created_by_id)"
    users ||--o{ book_copies : "взял (borrower_id)"
    authors ||--o{ books : "написал (author_id)"
    genres ||--o{ books : "относится (genre_id)"
    books ||--o{ book_copies : "имеет экземпляры (book_id)"

    users {
        int id PK
        string email UK "уникальный"
        string name
        enum role "USER | ADMIN"
        string password_hash "никогда не отдаётся в API"
        datetime created_at
        datetime updated_at
    }

    authors {
        int id PK
        string full_name
        int birth_year "nullable"
        string country "nullable"
        string bio "nullable"
        datetime created_at
        datetime updated_at
    }

    genres {
        int id PK
        string name UK "уникальный"
        string description "nullable"
        datetime created_at
        datetime updated_at
    }

    books {
        int id PK
        string title
        string isbn UK "уникальный"
        int published_year "nullable"
        int pages "nullable"
        string description "nullable"
        int author_id FK "-> authors.id, RESTRICT"
        int genre_id FK "-> genres.id, RESTRICT"
        int created_by_id FK "-> users.id, SET NULL"
        datetime created_at
        datetime updated_at
    }

    book_copies {
        int id PK
        string inventory_number UK "уникальный"
        enum status "AVAILABLE | BORROWED | LOST | WRITTEN_OFF"
        string location "nullable"
        int book_id FK "-> books.id, CASCADE"
        int borrower_id FK "-> users.id, SET NULL"
        datetime borrowed_at "nullable"
        datetime due_date "nullable"
        datetime created_at
        datetime updated_at
    }
```

## Связи

| Связь | Тип | Внешний ключ | При удалении родителя |
|---|---|---|---|
| Author -> Book | 1 : N | `books.author_id` | RESTRICT (API возвращает 409) |
| Genre -> Book | 1 : N | `books.genre_id` | RESTRICT (API возвращает 409) |
| Book -> BookCopy | 1 : N | `book_copies.book_id` | CASCADE (экземпляры удаляются) |
| User -> Book (создатель) | 1 : N | `books.created_by_id` | SET NULL |
| User -> BookCopy (заёмщик) | 1 : N | `book_copies.borrower_id` | SET NULL |
