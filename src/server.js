import { config } from './config/env.js';
import { prisma } from './config/prisma.js';
import { createApp } from './app.js';

const app = createApp();

async function start() {
  try {
    await prisma.$connect();
    console.log('Подключение к PostgreSQL установлено');
  } catch (err) {
    console.error('Не удалось подключиться к базе данных. Проверьте DATABASE_URL в .env');
    console.error(err.message);
    process.exit(1);
  }

  const server = app.listen(config.port, () => {
    console.log(`Library API запущен: http://localhost:${config.port}/api`);
  });

  const shutdown = async (signal) => {
    console.log(`\n${signal}: завершение работы...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
