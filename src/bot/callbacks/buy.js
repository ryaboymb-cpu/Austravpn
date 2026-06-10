import { CB } from '../../constants/callbacks.js';
import { texts } from '../texts.js';
import { keyboards } from '../keyboards.js';
import { editView } from '../render.js';
import { PLANS, getPlan } from '../../constants/plans.js';
import { userService } from '../../services/UserService.js';
import { subscriptionService, PurchaseError } from '../../services/SubscriptionService.js';
import { logger } from '../../utils/logger.js';

// Per-user lock to prevent double-tap purchases. The atomic DB debit is the
// real safeguard; this just avoids redundant work and confusing UI.
const buying = new Set();

const ERROR_MESSAGES = {
  INSUFFICIENT_FUNDS: () => texts.insufficientFunds(),
  TRIAL_ALREADY_USED: () => texts.trialUsed(),
  PROVISION_FAILED: () => texts.provisionFailed(),
  UNKNOWN_PLAN: () => texts.genericError(),
  USER_NOT_FOUND: () => texts.genericError(),
};

export function registerBuy(bot) {
  bot.callbackQuery(CB.BUY, async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await userService.getByTelegramId(ctx.from.id);
    await editView(ctx, texts.buyMenu(user, PLANS), keyboards.plans(PLANS, user));
  });

  bot.callbackQuery(new RegExp(`^${CB.BUY_PLAN}:(.+)$`), async (ctx) => {
    await ctx.answerCallbackQuery();
    const plan = getPlan(ctx.match[1]);
    if (!plan) return editView(ctx, texts.genericError(), keyboards.back(CB.BUY));

    const user = await userService.getByTelegramId(ctx.from.id);
    const enough = plan.isTrial || user.balanceKopecks >= plan.priceKopecks;
    await editView(ctx, texts.buyConfirm(plan, user), keyboards.buyConfirm(plan, enough));
  });

  bot.callbackQuery(new RegExp(`^${CB.BUY_CONFIRM}:(.+)$`), async (ctx) => {
    const userId = ctx.from.id;
    const planId = ctx.match[1];

    if (buying.has(userId)) {
      return ctx.answerCallbackQuery({ text: 'Обрабатываю предыдущий запрос…' });
    }
    buying.add(userId);

    try {
      await ctx.answerCallbackQuery();
      const result = await subscriptionService.purchasePlan(userId, planId);
      const user = await userService.getByTelegramId(userId);
      const message = result.plan.isTrial
        ? texts.trialSuccess(result.plan, result.expireAt, result.subscriptionUrl)
        : texts.purchaseSuccess(result.plan, result.expireAt, result.subscriptionUrl);
      await editView(ctx, message, keyboards.afterPurchase(user));
    } catch (err) {
      if (err instanceof PurchaseError) {
        const build = ERROR_MESSAGES[err.code] || (() => texts.genericError());
        await editView(ctx, build(), keyboards.back(CB.BUY));
      } else {
        logger.error('purchase handler error', err.message);
        await editView(ctx, texts.genericError(), keyboards.back(CB.BUY));
      }
    } finally {
      buying.delete(userId);
    }
  });
}
