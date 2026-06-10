import { CB } from '../../constants/callbacks.js';
import { texts } from '../texts.js';
import { keyboards } from '../keyboards.js';
import { editView } from '../render.js';
import { config } from '../../config/index.js';
import { pendingInput } from '../../utils/pendingInput.js';
import { paymentService } from '../../services/PaymentService.js';
import { cryptoPayService } from '../../services/CryptoPayService.js';
import { userService } from '../../services/UserService.js';
import { kopecksToRub } from '../../utils/money.js';
import { logger } from '../../utils/logger.js';

const minRub = () => kopecksToRub(config.topup.minKopecks);
const maxRub = () => kopecksToRub(config.topup.maxKopecks);

/** Create an invoice for the given RUB amount and render the payment screen. */
export async function startInvoice(ctx, amountRub) {
  try {
    const { invoiceId, payUrl, amountKopecks } = await paymentService.createTopUp(ctx.from.id, amountRub);
    if (!payUrl) throw new Error('NO_PAY_URL');
    await editView(ctx, texts.invoiceCreated(amountKopecks), keyboards.invoice(payUrl, invoiceId));
  } catch (err) {
    if (err.message === 'AMOUNT_OUT_OF_RANGE') {
      return editView(ctx, texts.invalidAmount(minRub(), maxRub()), keyboards.topupAmounts(config.topup.presetsRub));
    }
    logger.error('startInvoice error', err.message);
    await editView(ctx, texts.genericError(), keyboards.back(CB.MENU));
  }
}

export function registerTopup(bot) {
  bot.callbackQuery(CB.TOPUP, async (ctx) => {
    await ctx.answerCallbackQuery();
    pendingInput.clear(ctx.from.id);
    const user = await userService.getByTelegramId(ctx.from.id);
    await editView(ctx, texts.topupMenu(user), keyboards.topupAmounts(config.topup.presetsRub));
  });

  bot.callbackQuery(new RegExp(`^${CB.TOPUP_AMOUNT}:(\\d+)$`), async (ctx) => {
    await ctx.answerCallbackQuery();
    await startInvoice(ctx, Number.parseInt(ctx.match[1], 10));
  });

  bot.callbackQuery(CB.TOPUP_CUSTOM, async (ctx) => {
    await ctx.answerCallbackQuery();
    pendingInput.set(ctx.from.id, 'topup_amount');
    await editView(ctx, texts.topupCustomPrompt(minRub(), maxRub()), keyboards.back(CB.TOPUP));
  });

  bot.callbackQuery(new RegExp(`^${CB.TOPUP_CHECK}:(.+)$`), async (ctx) => {
    const invoiceId = ctx.match[1];
    try {
      const invoices = await cryptoPayService.getInvoices([invoiceId]);
      const invoice = invoices.find((i) => String(i.invoice_id) === String(invoiceId));

      if (invoice && invoice.status === 'paid') {
        const result = await paymentService.creditPaidInvoice(invoice);
        await ctx.answerCallbackQuery({
          text: result.credited ? 'Оплата получена! Баланс пополнен.' : 'Этот платёж уже зачислен.',
        });
        const user = await userService.getByTelegramId(ctx.from.id);
        await editView(ctx, texts.profile(user), keyboards.profile(user));
      } else {
        await ctx.answerCallbackQuery({ text: 'Оплата ещё не поступила.', show_alert: true });
      }
    } catch (err) {
      logger.error('topup check error', err.message);
      await ctx.answerCallbackQuery({ text: 'Не удалось проверить. Попробуйте позже.' });
    }
  });
}
