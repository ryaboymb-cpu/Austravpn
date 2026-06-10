import { Bot, GrammyError, HttpError } from 'grammy';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { ensureUser } from './middlewares/ensureUser.js';
import { registerStart } from './commands/start.js';
import { registerMenu } from './callbacks/menu.js';
import { registerBuy } from './callbacks/buy.js';
import { registerTopup } from './callbacks/topup.js';
import { registerTextInput } from './handlers/textInput.js';

export async function createBot() {
  const bot = new Bot(config.bot.token);

  bot.use(ensureUser);

  registerStart(bot);
  registerMenu(bot);
  registerBuy(bot);
  registerTopup(bot);
  // Text input must be registered after callbacks so it only catches free text.
  registerTextInput(bot);

  bot.catch((err) => {
    const ctx = err.ctx;
    const error = err.error;
    logger.error(`Bot error while handling update ${ctx?.update?.update_id}`);
    if (error instanceof GrammyError) logger.error('Telegram API error:', error.description);
    else if (error instanceof HttpError) logger.error('Network error contacting Telegram:', error.message);
    else logger.error(error);
  });

  await bot.api
    .setMyCommands([
      { command: 'start', description: 'Главное меню' },
      { command: 'profile', description: 'Профиль и подписка' },
      { command: 'buy', description: 'Купить подписку' },
      { command: 'help', description: 'Помощь' },
    ])
    .catch((e) => logger.warn('setMyCommands failed', e.message));

  return bot;
}
