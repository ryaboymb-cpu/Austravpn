import { panelService } from './PanelService.js';
import { userService } from './UserService.js';
import { getPlan } from '../constants/plans.js';
import { logger } from '../utils/logger.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export class PurchaseError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'PurchaseError';
    this.code = code;
  }
}

class SubscriptionService {
  /** Extend from the current expiry if still active, otherwise from now. */
  #computeNewExpiry(currentExpireAt, days) {
    const now = Date.now();
    const hasActive = currentExpireAt && new Date(currentExpireAt).getTime() > now;
    const base = hasActive ? new Date(currentExpireAt).getTime() : now;
    return new Date(base + days * DAY_MS);
  }

  /** Ensure a panel user exists and has its expiry extended by `days`. */
  async #provision(telegramId, days) {
    let panelUser = await panelService.getUserByTelegramId(telegramId);
    let newExpiry;

    if (panelUser?.uuid) {
      newExpiry = this.#computeNewExpiry(panelUser.expireAt, days);
      panelUser = await panelService.updateUser({
        uuid: panelUser.uuid,
        expireAt: newExpiry,
        status: 'ACTIVE',
      });
    } else {
      newExpiry = this.#computeNewExpiry(null, days);
      panelUser = await panelService.createUser({ telegramId, expireAt: newExpiry });
    }

    const subscriptionUrl = panelUser.subscriptionUrl || panelUser.subscription_url || null;
    return {
      panelUuid: panelUser.uuid,
      username: panelUser.username,
      subscriptionUrl,
      expireAt: panelUser.expireAt ? new Date(panelUser.expireAt) : newExpiry,
    };
  }

  async purchasePlan(telegramId, planId) {
    const plan = getPlan(planId);
    if (!plan) throw new PurchaseError('UNKNOWN_PLAN');

    if (plan.isTrial) return this.#claimTrial(telegramId, plan);

    // 1) Atomic debit — prevents double-spend / race conditions.
    const debited = await userService.debitBalance(telegramId, plan.priceKopecks);
    if (!debited) throw new PurchaseError('INSUFFICIENT_FUNDS');

    // 2) Provision in the panel. Refund the balance if provisioning fails.
    try {
      const result = await this.#provision(telegramId, plan.days);
      await userService.setPanelData(telegramId, result);
      logger.info(`User ${telegramId} bought plan "${plan.id}" (+${plan.days}d)`);
      return { plan, ...result };
    } catch (err) {
      await userService.creditBalance(telegramId, plan.priceKopecks);
      logger.error(`Provision failed for ${telegramId}; refunded ${plan.priceKopecks} kopecks`, err.message);
      throw new PurchaseError('PROVISION_FAILED', 'Не удалось активировать подписку, баланс возвращён');
    }
  }

  async #claimTrial(telegramId, plan) {
    const user = await userService.getByTelegramId(telegramId);
    if (!user) throw new PurchaseError('USER_NOT_FOUND');
    if (user.trialUsed) throw new PurchaseError('TRIAL_ALREADY_USED');

    const result = await this.#provision(telegramId, plan.days);
    await userService.setPanelData(telegramId, result);
    await userService.markTrialUsed(telegramId);
    logger.info(`User ${telegramId} claimed trial (+${plan.days}d)`);
    return { plan, ...result };
  }
}

export const subscriptionService = new SubscriptionService();
