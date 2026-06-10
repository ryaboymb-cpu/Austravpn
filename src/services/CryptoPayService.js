import axios from 'axios';
import crypto from 'node:crypto';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

export class CryptoPayError extends Error {
  constructor(message, { code } = {}) {
    super(message);
    this.name = 'CryptoPayError';
    this.code = code;
  }
}

/**
 * Client for the Crypto Pay API (@CryptoBot).
 * Invoices are priced in fiat (RUB) and paid in TON.
 * Docs: https://help.crypt.bot / https://help.send.tg/en/articles/10279948-crypto-pay-api
 */
class CryptoPayService {
  constructor() {
    this.http = axios.create({
      baseURL: `${config.cryptoPay.apiUrl.replace(/\/+$/, '')}/api`,
      timeout: 15000,
      headers: {
        'Crypto-Pay-API-Token': config.cryptoPay.token,
        'Content-Type': 'application/json',
      },
    });
    // Webhook secret = SHA256(token) as raw bytes.
    this._webhookSecret = crypto.createHash('sha256').update(config.cryptoPay.token).digest();
  }

  async #call(method, params = {}) {
    try {
      const response = await this.http.post(`/${method}`, params);
      const body = response.data;
      if (!body || body.ok !== true) {
        const err = body?.error;
        throw new CryptoPayError(`CryptoPay ${method} error: ${err?.name || 'unknown'}`, {
          code: err?.code,
        });
      }
      return body.result;
    } catch (err) {
      if (err instanceof CryptoPayError) throw err;
      logger.error(`CryptoPay ${method} failed`, err.response?.data || err.message);
      throw new CryptoPayError(`CryptoPay request failed: ${method}`);
    }
  }

  async getMe() {
    return this.#call('getMe');
  }

  async createInvoice({ amountRub, payload, description }) {
    const result = await this.#call('createInvoice', {
      currency_type: 'fiat',
      fiat: config.cryptoPay.fiat,
      accepted_assets: config.cryptoPay.asset,
      amount: String(amountRub),
      description: description ? description.slice(0, 1024) : undefined,
      payload,
      expires_in: config.cryptoPay.invoiceExpiresIn,
      allow_anonymous: false,
    });
    return result;
  }

  async getInvoices(invoiceIds) {
    const ids = Array.isArray(invoiceIds) ? invoiceIds.join(',') : String(invoiceIds);
    const result = await this.#call('getInvoices', { invoice_ids: ids });
    return result?.items || [];
  }

  /** Validate a webhook request body against its signature header. */
  verifyWebhook(rawBody, signatureHeader) {
    if (!signatureHeader) return false;
    const computed = crypto.createHmac('sha256', this._webhookSecret).update(rawBody).digest('hex');
    try {
      return crypto.timingSafeEqual(Buffer.from(computed, 'hex'), Buffer.from(signatureHeader, 'hex'));
    } catch {
      return false;
    }
  }
}

export const cryptoPayService = new CryptoPayService();
