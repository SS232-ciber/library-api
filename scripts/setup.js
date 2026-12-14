// Первичная настройка проекта одной командой:  npm run setup
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { stdin as input, stdout as output } from 'node:process';
// readline используется через асинхронный итератор строк: так ввод не теряется
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envPath = path.join(root, '.env');
const examplePath = path.join(root, '.env.example');

function run(title, command, args) {
  console.log(`\n${title}\n  ${command} ${args.join(' ')}\n`);
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', shell: true });
  if (result.status !== 0) {
    console.error(`\nШаг "${title}" завершился с ошибкой.`);
    console.error('  Частые причины:');
    console.error('  • неверный пароль PostgreSQL -> удалите файл .env и снова выполните npm run setup');
    console.error('  • PostgreSQL не запущен -> Win+R -> services.msc -> postgresql -> "Запустить"');
    process.exit(result.status ?? 1);
  }
}

async function createEnv() {
  const rl = createInterface({ input, terminal: false });
  const lines = rl[Symbol.asyncIterator]();
  const ask = async (prompt) => {
    output.write(prompt);
    const { value, done } = await lines.next();
    if (done) throw new Error('Ввод прерван');
    return value.trim();
  };

  console.log('Настройка подключения к PostgreSQL (Enter - значение в скобках).\n');

  const user = (await ask('Пользователь PostgreSQL (postgres): ')) || 'postgres';
  let password = '';
  while (!password) {
    password = await ask('Пароль PostgreSQL (который вы задали при установке): ');
  }
  const host = (await ask('Хост (localhost): ')) || 'localhost';
  const port = (await ask('Порт (5432): ')) || '5432';
  const db = (await ask('Имя базы данных (library_db): ')) || 'library_db';
  const adminPassword = (await ask('Пароль администратора API (Admin12345): ')) || 'Admin12345';
  rl.close();

  const url = `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${db}?schema=public`;

  let content = readFileSync(examplePath, 'utf8');
  content = content
    .replace(/^DATABASE_URL=.*$/m, `DATABASE_URL="${url}"`)
    .replace(/^JWT_SECRET=.*$/m, `JWT_SECRET="${randomBytes(48).toString('hex')}"`)
    .replace(/^SEED_ADMIN_PASSWORD=.*$/m, `SEED_ADMIN_PASSWORD="${adminPassword}"`);

  writeFileSync(envPath, content, 'utf8');
  console.log('\nФайл .env создан (он не попадёт в Git).');
}

async function main() {
  console.log('=== Library API: первичная настройка ===\n');

  if (!existsSync(path.join(root, 'node_modules'))) {
    run('Установка зависимостей', 'npm', ['install']);
  }

  if (existsSync(envPath)) {
    console.log('Файл .env уже существует - использую его.');
  } else {
    await createEnv();
  }

  run('Создание базы данных и таблиц', 'npx', ['prisma', 'migrate', 'dev', '--name', 'init']);
  run('Заполнение тестовыми данными', 'npx', ['prisma', 'db', 'seed']);

  const env = readFileSync(envPath, 'utf8');
  const adminEmail = env.match(/^SEED_ADMIN_EMAIL="?([^"\n]*)"?/m)?.[1] ?? 'admin@library.local';
  const adminPass = env.match(/^SEED_ADMIN_PASSWORD="?([^"\n]*)"?/m)?.[1] ?? '';

  console.log('\n=== Готово! ===');
  console.log('Запуск сервера:  F5 в VS Code  или  npm run dev');
  console.log('Проверка:        http://localhost:3000/api/books');
  console.log(`Администратор:   ${adminEmail} / ${adminPass}`);
  console.log('Читатель:        reader@library.local / Reader12345');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
