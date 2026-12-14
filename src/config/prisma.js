import { PrismaClient } from '@prisma/client';

// один клиент prisma на всё приложение
export const prisma = new PrismaClient();
