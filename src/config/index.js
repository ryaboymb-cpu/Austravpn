import dotenv from 'dotenv';

dotenv.config();

function required(name) {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`[config] Missing required env variable: ${name}`);
  }
  return value.trim();
}

function optional(name, fallback) {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : fallback;
}

function integer(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value.trim() === '') return fallback;
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) throw new Error(`[config] Env ${name} must be an integer`);
  return parsed;
}

function list(name, fallback = '') {
  return optional(name, fallback)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export const config = {
  brand: optional('BRAND_NAME', 'Austra'),

  bot: {
    token: required('BOT_TOKEN'),
    adminIds: list('ADMIN_IDS').map(Number).filter((n) => !Number.isNaN(n)),
  },

  mongo: {
    uri: required('MONGODB_URI'),
  },

  panel: {
    baseUrl: required('REMNAWAVE_BASE_URL').replace(/\/+$/, ''),
    token: required('REMNAWAVE_TOKEN'),
    squadUuid: required('REMNAWAVE_SQUAD_UUID'),
    trafficLimitBytes: integer('REMNAWAVE_TRAFFIC_LIMIT_BYTES', 0), // 0 = unlimited
    trafficStrategy: optional('REMNAWAVE_TRAFFIC_STRATEGY', 'NO_RESET'),
    usernamePrefix: optional('REMNAWAVE_USERNAME_PREFIX', 'austra'),
  },

  cryptoPay: {
    token: required('CRYPTO_PAY_TOKEN'),
    apiUrl: optional('CRYPTO_PAY_API_URL', 'https://pay.crypt.bot'),
    asset: optional('CRYPTO_PAY_ASSET', 'TON'),
    fiat: optional('CRYPTO_PAY_FIAT', 'RUB'),
    invoiceExpiresIn: integer('CRYPTO_PAY_INVOICE_EXPIRES_IN', 1800), // seconds
  },

  web: {
    port: integer('PORT', 3000),
    webhookPath: optional('CRYPTO_PAY_WEBHOOK_PATH', '/webhook/cryptopay'),
    publicUrl: optional('PUBLIC_URL', '').replace(/\/+$/, ''),
  },

  topup: {
    minKopecks: integer('TOPUP_MIN_RUB', 50) * 100,
    maxKopecks: integer('TOPUP_MAX_RUB', 100000) * 100,
    presetsRub: list('TOPUP_PRESETS_RUB', '150,300,500,1000')
      .map((n) => Number.parseInt(n, 10))
      .filter((n) => !Number.isNaN(n)),
  },

  reminderDaysBefore: integer('REMINDER_DAYS_BEFORE', 2),
  logLevel: optional('LOG_LEVEL', 'info'),
};
