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

  #extractSubUrl(u) {
    if (!u) return null;
    const direct = u.subscriptionUrl || u.subscription_url || u.happLink || u.subscription;
    if (direct) return direct;
    const subBase = (process.env.SUB_PUBLIC_URL || '').replace(/\/+$/, '');
    const shortId = u.shortUuid || u.subscriptionUuid || u.shortId || null;
    return subBase && shortId ? `${subBase}/${shortId}` : null;
  }

  async #provision(telegramId, days) {
    const existing = await panelService.getUserByTelegramId(telegramId);
    let resp;
    let newExpiry;

    if (existing?.uuid) {
      newExpiry = this.#computeNewExpiry(existing.expireAt, days);
      resp = await panelService.updateUser({ uuid: existing.uuid, expireAt: newExpiry, status: 'ACTIVE' });
    } else {
      newExpiry = this.#computeNewExpiry(null, days);
      resp = await panelService.createUser({ telegramId, expireAt: newExpiry });
    }

    // Берём самый полный объект (ответ API в приоритете) и логируем его поля.
    const u = (resp && resp.uuid) ? resp : (existing && existing.uuid ? existing : (resp || {}));
    logger.info(`Panel fields for ${telegramId}: ${Object.keys(u).join(',') || 'EMPTY'}`);

    const subscriptionUrl = this.#extractSubUrl(u);
    if (!subscriptionUrl) {
      logger.warn(`No subscriptionUrl for ${telegramId}. SUB_PUBLIC_URL set: ${Boolean(process.env.SUB_PUBLIC_URL)}`);
    }

    return {
      panelUuid: u.uuid,
      username: u.username,
      subscriptionUrl,
      expireAt: u.expireAt ? new Date(u.expireAt) : newExpiry,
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
