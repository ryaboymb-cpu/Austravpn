import { User } from '../db/models/User.js';

class UserService {
  /** Upsert the local user record from a Telegram `from` object. */
  async getOrCreate(from) {
    return User.findOneAndUpdate(
      { telegramId: from.id },
      {
        $setOnInsert: { telegramId: from.id },
        $set: {
          username: from.username || null,
          firstName: from.first_name || null,
          languageCode: from.language_code || null,
          isBlocked: false,
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
  }

  async getByTelegramId(telegramId) {
    return User.findOne({ telegramId });
  }

  async creditBalance(telegramId, amountKopecks) {
    return User.findOneAndUpdate(
      { telegramId },
      { $inc: { balanceKopecks: amountKopecks } },
      { new: true },
    );
  }

  /**
   * Atomically debit the balance. The `$gte` guard in the filter means the
   * update only applies if funds are sufficient — this prevents double-spend
   * and race conditions from concurrent taps. Returns the updated user, or
   * null if the balance was insufficient.
   */
  async debitBalance(telegramId, amountKopecks) {
    return User.findOneAndUpdate(
      { telegramId, balanceKopecks: { $gte: amountKopecks } },
      { $inc: { balanceKopecks: -amountKopecks } },
      { new: true },
    );
  }

  async setPanelData(telegramId, { panelUuid, panelUsername, subscriptionUrl, expireAt }) {
    const $set = { disabledForExpiry: false, expiryReminderSentFor: null };
    if (panelUuid !== undefined) $set.panelUuid = panelUuid;
    if (panelUsername !== undefined) $set.panelUsername = panelUsername;
    if (subscriptionUrl !== undefined) $set.subscriptionUrl = subscriptionUrl;
    if (expireAt !== undefined) $set.expireAt = expireAt;
    return User.findOneAndUpdate({ telegramId }, { $set }, { new: true });
  }

  async markTrialUsed(telegramId) {
    return User.findOneAndUpdate({ telegramId }, { $set: { trialUsed: true } }, { new: true });
  }
}

export const userService = new UserService();
