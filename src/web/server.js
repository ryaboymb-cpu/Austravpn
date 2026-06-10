import express from 'express';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { cryptoPayService } from '../services/CryptoPayService.js';
import { paymentService } from '../services/PaymentService.js';

/**
 * Creates the HTTP server. Two routes only:
 *  - GET  /health          → liveness probe (used by Render)
 *  - POST <webhookPath>    → CryptoPay invoice updates (raw body for signature check)
 *
 * `onCredited({ telegramId, amountKopecks })` is invoked after a successful,
 * first-time credit so the caller can notify the user.
 */
export function createWebServer(onCredited) {
  const app = express();

  app.get('/health', (req, res) => res.json({ ok: true, service: config.brand }));

  app.post(config.web.webhookPath, express.raw({ type: '*/*' }), async (req, res) => {
    let acknowledged = false;
    try {
      const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);
      const signature = req.get('crypto-pay-api-signature');

      if (!cryptoPayService.verifyWebhook(raw, signature)) {
        logger.warn('Rejected CryptoPay webhook: invalid signature');
        return res.status(401).json({ ok: false });
      }

      // Acknowledge immediately so CryptoPay doesn't retry on slow processing.
      res.status(200).json({ ok: true });
      acknowledged = true;

      const update = JSON.parse(raw);
      if (update.update_type === 'invoice_paid' && update.payload) {
        const result = await paymentService.creditPaidInvoice(update.payload);
        if (result.credited && typeof onCredited === 'function') {
          await onCredited(result).catch((e) => logger.error('onCredited handler error', e.message));
        }
      }
    } catch (err) {
      logger.error('Webhook processing error', err.message);
      // Already acked → the reconcile job will catch anything we dropped.
      if (!acknowledged && !res.headersSent) res.status(200).json({ ok: true });
    }
  });

  return app;
}
