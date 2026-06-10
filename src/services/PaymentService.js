import { Payment } from '../db/models/Payment.js';
import { userService } from './UserService.js';
import { cryptoPayService } from './CryptoPayService.js';
import { rubToKopecks } from '../utils/money.js';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

class PaymentService {
  /** Create a top-up invoice for `amountRub` rubles. */
  async createTopUp(telegramId, amountRub) {
    const amountKopecks = rubToKopecks(amountRub);
    if (amountKopecks < config.topup.minKopecks || amountKopecks > config.topup.maxKopecks) {
      throw new Error('AMOUNT_OUT_OF_RANGE');
    }

    const invoice = await cryptoPayService.createInvoice({
      amountRub,
      payload: JSON.stringify({ t: telegramId, k: amountKopecks }),
      description: `Пополнение баланса ${config.brand} на ${amountRub} ₽`,
    });

    const invoiceId = String(invoice.invoice_id);
    const payUrl =
      invoice.bot_invoice_url || invoice.mini_app_invoice_url || invoice.pay_url || null;

    await Payment.findOneAndUpdate(
      { invoiceId },
      { $setOnInsert: { invoiceId, telegramId, amountKopecks, status: 'pending', payUrl } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    return { invoiceId, payUrl, amountKopecks };
  }

  /**
   * Credit a paid invoice exactly once. The status transition pending -> credited
   * is atomic, so a webhook and a poll racing on the same invoice can never
   * double-credit. Returns { credited, telegramId, amountKopecks }.
   */
  async creditPaidInvoice(invoice) {
    const invoiceId = String(invoice.invoice_id);

    const claimed = await Payment.findOneAndUpdate(
      { invoiceId, status: 'pending' },
      {
        $set: {
          status: 'credited',
          creditedAt: new Date(),
          asset: invoice.asset || invoice.paid_asset || null,
          paidAmount: invoice.paid_amount || invoice.amount || null,
        },
      },
      { new: true },
    );

    if (!claimed) {
      // Unknown invoice or already credited.
      return { credited: false };
    }

    const user = await userService.creditBalance(claimed.telegramId, claimed.amountKopecks);
    logger.info(`Credited ${claimed.amountKopecks} kopecks to ${claimed.telegramId} (invoice ${invoiceId})`);
    return { credited: true, telegramId: claimed.telegramId, amountKopecks: claimed.amountKopecks, user };
  }

  /** Safety net for missed webhooks: poll pending invoices from the last 24h. */
  async reconcilePending() {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const pendings = await Payment.find({ status: 'pending', createdAt: { $gte: since } }).limit(100);
    if (!pendings.length) return [];

    const invoices = await cryptoPayService.getInvoices(pendings.map((p) => p.invoiceId));
    const credited = [];

    for (const invoice of invoices) {
      if (invoice.status === 'paid') {
        const result = await this.creditPaidInvoice(invoice);
        if (result.credited) credited.push(result);
      } else if (invoice.status === 'expired') {
        await Payment.findOneAndUpdate(
          { invoiceId: String(invoice.invoice_id), status: 'pending' },
          { $set: { status: 'expired' } },
        );
      }
    }

    return credited;
  }
}

export const paymentService = new PaymentService();
