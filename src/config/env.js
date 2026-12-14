import 'dotenv/config';

// настройки из .env

function required(name) {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(`Переменная окружения ${name} не задана. Проверьте файл .env`);
  }
  return value;
}

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32) {
  throw new Error('JWT_SECRET должен содержать минимум 32 символа');
}

export const config = {
  port: Number(process.env.PORT) || 3000,
  databaseUrl: required('DATABASE_URL'),
  jwt: {
    secret: jwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  },
  bcryptSaltRounds: Number(process.env.BCRYPT_SALT_ROUNDS) || 10,
  isProduction: process.env.NODE_ENV === 'production',
};
