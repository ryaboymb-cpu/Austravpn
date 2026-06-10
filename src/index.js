import { config } from './config/index.js';
import { logger } from './utils/logger.js';
import { connectDatabase } from './db/connect.js';
import { createBot } from './bot/bot.js';
import { createWebServer } from './web/server.js';
import { startJobs } from './jobs/subscriptionMaintenance.js';
import { cryptoPayService } from './services/CryptoPayService.js';
import { panelService } from './services/PanelService.js';
import { texts } from './bot/texts.js';

async function bootstrap() {
  await connectDatabase();

  // Integration sanity checks (fail-soft: log, but keep running).
  try {
    const me = await cryptoPayService.getMe();
    logger.info(`CryptoPay app OK: ${me?.name || me?.app_id || 'connected'}`);
  } catch (err) {
    logger.error('CryptoPay getMe failed — check CRYPTO_PAY_TOKEN:', err.message);
  }
  try {
    await panelService.healthCheck();
    logger.info('Remnawave panel reachable');
  } catch (err) {
    logger.error('Remnawave health check failed — check REMNAWAVE_BASE_URL / REMNAWAVE_TOKEN:', err.message);
  }

  const bot = await createBot();

  const onCredited = async ({ telegramId, amountKopecks }) => {
    await bot.api
      .sendMessage(telegramId, texts.balanceCredited(amountKopecks), { parse_mode: 'HTML' })
      .catch(() => {});
  };

  const app = createWebServer(onCredited);
  const server = app.listen(config.web.port, () => logger.info(`Web server listening on :${config.web.port}`));

  startJobs(bot);

  // Register shutdown handlers BEFORE starting the (long-polling) bot loop.
  const shutdown = async (signal) => {
    logger.info(`Received ${signal}, shutting down…`);
    try {
      await bot.stop();
    } catch (e) {
      logger.warn('bot.stop error', e.message);
    }
    server.close();
    process.exit(0);
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));

  bot.start({ onStart: (info) => logger.info(`Bot @${info.username} started (long polling)`) });
}

bootstrap().catch((err) => {
  logger.error('Fatal bootstrap error:', err);
  process.exit(1);
});
