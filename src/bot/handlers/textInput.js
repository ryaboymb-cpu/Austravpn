import { pendingInput } from '../../utils/pendingInput.js';
import { config } from '../../config/index.js';
import { texts } from '../texts.js';
import { kopecksToRub } from '../../utils/money.js';
import { startInvoice } from '../callbacks/topup.js';

export function registerTextInput(bot) {
  bot.on('message:text', async (ctx, next) => {
    if (pendingInput.get(ctx.from.id) !== 'topup_amount') return next();

    const minRub = kopecksToRub(config.topup.minKopecks);
    const maxRub = kopecksToRub(config.topup.maxKopecks);
    const value = Number(ctx.message.text.trim().replace(',', '.'));

    if (!Number.isFinite(value) || value < minRub || value > maxRub) {
      return ctx.reply(texts.invalidAmount(minRub, maxRub), { parse_mode: 'HTML' });
    }

    pendingInput.clear(ctx.from.id);
    await startInvoice(ctx, Math.round(value));
  });
}
