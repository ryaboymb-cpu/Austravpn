import cron from 'node-cron';
import { User } from '../db/models/User.js';
import { panelService } from '../services/PanelService.js';
import { paymentService } from '../services/PaymentService.js';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { texts } from '../bot/texts.js';

export function startJobs(bot) {
  // Every 10 minutes: reconcile pending invoices (safety net for missed webhooks).
  cron.schedule('*/10 * * * *', async () => {
    try {
      const credited = await paymentService.reconcilePending();
      for (const item of credited) {
        await bot.api
          .sendMessage(item.telegramId, texts.balanceCredited(item.amountKopecks), { parse_mode: 'HTML' })
          .catch(() => {});
      }
    } catch (err) {
      logger.error('reconcile job error', err.message);
    }
  });

  // Daily at 12:00 (server time): expiry reminders + disable expired accounts.
  cron.schedule('0 12 * * *', async () => {
    try {
      await runExpirySweep(bot);
    } catch (err) {
      logger.error('expiry job error', err.message);
    }
  });

  logger.info('Scheduled jobs started');
}

async function runExpirySweep(bot) {
  const now = new Date();
  const soon = new Date(now.getTime() + config.reminderDaysBefore * 24 * 60 * 60 * 1000);

  // 1) Remind users whose subscription expires within the reminder window.
  const expiring = await User.find({
    panelUuid: { $ne: null },
    expireAt: { $gt: now, $lte: soon },
  });
  for (const user of expiring) {
    const already =
      user.expiryReminderSentFor &&
      new Date(user.expiryReminderSentFor).getTime() === new Date(user.expireAt).getTime();
    if (already) continue;

    await bot.api
      .sendMessage(user.telegramId, texts.expiryReminder(user.expireAt), { parse_mode: 'HTML' })
      .catch(() => {});
    user.expiryReminderSentFor = user.expireAt;
    await user.save().catch(() => {});
  }

  // 2) Disable expired accounts in the panel (once per expiry).
  const expired = await User.find({
    panelUuid: { $ne: null },
    expireAt: { $lte: now },
    disabledForExpiry: { $ne: true },
  });
  for (const user of expired) {
    try {
      await panelService.disableUser(user.panelUuid);
      user.disabledForExpiry = true;
      await user.save().catch(() => {});
      logger.info(`Disabled expired panel user for ${user.telegramId}`);
    } catch (err) {
      logger.warn(`Failed to disable expired user ${user.telegramId}: ${err.message}`);
    }
  }
}
