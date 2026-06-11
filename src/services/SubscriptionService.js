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
  #computeNewExpiry(currentExpireAt, days) {
    const now = Date.now();
    const hasActive = currentExpireAt && new Date(currentExpireAt).getTime() > now;
    const base = hasActive ? new Date(currentExpireAt).getTime() : now;
    return new Date(base + days * DAY_MS);
  }

  // Достаём ссылку-подписку из объекта юзера (на любой случай по названию поля).
  #extractSubUrl(panelUser) {
    if (!panelUser) return null;
    const direct = panelUser.subscriptionUrl || panelUser.subscription_url;
    if (direct) return direct;
    const subBase = (process.env.SUB_PUBLIC_URL || '').replace(/\/+$/, '');
    const shortId = panelUser.shortUuid || panelUser.subscriptionUuid || null;
    return subBase && shortId ? `${subBase}/${shortId}` : null;
  }

  async #provision(telegramId, days) {
    let panelUser = await panelService.getUserByTelegramId(telegramId);
    let newExpiry;

    if (panelUser?.uuid) {
      newExpiry = this.#computeNewExpiry(panelUser.expireAt, days);
      await panelService.updateUser({ uuid: panelUser.uuid, expireAt: newExpiry, status: 'ACTIVE' });
    } else {
      newExpiry = this.#computeNewExpiry(null, days);
      await panelService.createUser({ telegramId, expireAt: newExpiry });
    }

    // Перечитываем юзера целиком — так ссылка-подписка точно будет в ответе.
    const fresh = (await panelService.getUserByTelegramId(telegramId)) || panelUser || {};
    const subscriptionUrl = this.#extractSubUrl(fresh);
    if (!subscriptionUrl) {
      logger.warn(`No subscriptionUrl for ${telegramId}. Keys: ${Object.keys(fresh).join(', ')}`);
    }

    return {
      panelUuid: fresh.uuid,
      username: fresh.username,
      subscriptionUrl,
      expireAt: fresh.expireAt ? new Date(fresh.expireAt) : newExpiry,
    };
  }

  async purchasePlan(telegramId, planId) {
    const plan = getPlan(planId);
    if (!plan) throw new PurchaseError('UNKNOWN_PLAN');
    if (plan.isTrial) return this.#claimTrial(telegramId, plan);

    const debited = await userService.debitBalance(telegramId, plan.priceKopecks);
    if (!debited) throw new PurchaseError('INSUFFICIENT_FUNDS');

    try {
      const result = await this.#provision(telegramId, plan.days);
      await userService.setPanelData(telegramId, result);
      logger.info(`User ${telegramId} bought plan "${plan.id}" (+${plan.days}d)`);
      return { plan, ...result };
    } catch (err) {
      await userService.creditBalance(telegramId, plan.priceKopecks);
      logger.error(`Provision failed for ${telegramId}; refunded`, err.message);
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
