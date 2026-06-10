import axios from 'axios';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

export class PanelError extends Error {
  constructor(message, { status, data } = {}) {
    super(message);
    this.name = 'PanelError';
    this.status = status;
    this.data = data;
  }
}

/**
 * Thin client for the Remnawave REST API.
 * Everything panel-specific is isolated here. If your panel version uses
 * different field names, this is the ONLY file you need to adjust — check
 * your panel's Swagger at  <REMNAWAVE_BASE_URL>/docs
 *
 * Responses are wrapped by the panel as { "response": ... }, which is unwrapped here.
 */
class PanelService {
  constructor() {
    const base = config.panel.baseUrl.endsWith('/api')
      ? config.panel.baseUrl
      : `${config.panel.baseUrl}/api`;

    this.http = axios.create({
      baseURL: base,
      timeout: 15000,
      headers: {
        Authorization: `Bearer ${config.panel.token}`,
        'Content-Type': 'application/json',
      },
    });
  }

  #unwrap(response) {
    const body = response?.data;
    if (body && typeof body === 'object' && 'response' in body) return body.response;
    return body;
  }

  async #request(method, url, data) {
    try {
      const response = await this.http.request({ method, url, data });
      return this.#unwrap(response);
    } catch (err) {
      const status = err.response?.status;
      const payload = err.response?.data;
      logger.error(`Panel ${method.toUpperCase()} ${url} failed`, status ?? '', payload || err.message);
      throw new PanelError(`Remnawave request failed (${method.toUpperCase()} ${url})`, {
        status,
        data: payload,
      });
    }
  }

  buildUsername(telegramId) {
    return `${config.panel.usernamePrefix}_${telegramId}`;
  }

  async healthCheck() {
    return this.#request('get', '/system/health');
  }

  /** Returns the first panel user linked to this telegram id, or null. */
  async getUserByTelegramId(telegramId) {
    const data = await this.#request('get', `/users/by-telegram-id/${telegramId}`);
    const listing = Array.isArray(data) ? data : Array.isArray(data?.users) ? data.users : [];
    return listing.length ? listing[0] : null;
  }

  async createUser({ telegramId, expireAt }) {
    const payload = {
      username: this.buildUsername(telegramId),
      status: 'ACTIVE',
      telegramId,
      expireAt: new Date(expireAt).toISOString(),
      trafficLimitBytes: config.panel.trafficLimitBytes,
      trafficLimitStrategy: config.panel.trafficStrategy,
      // Grants access to the servers contained in this internal squad.
      activeInternalSquads: [config.panel.squadUuid],
    };
    return this.#request('post', '/users', payload);
  }

  async updateUser({ uuid, expireAt, status }) {
    const payload = { uuid };
    if (expireAt) payload.expireAt = new Date(expireAt).toISOString();
    if (status) payload.status = status;
    return this.#request('patch', '/users', payload);
  }

  async disableUser(uuid) {
    return this.#request('post', `/users/${uuid}/actions/disable`);
  }

  async enableUser(uuid) {
    return this.#request('post', `/users/${uuid}/actions/enable`);
  }
}

export const panelService = new PanelService();
