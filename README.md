# Austra VPN — Telegram bot

Telegram bot for **Austra VPN**: users top up a **balance with TON** (via @CryptoBot),
then buy **subscriptions from that balance**. Subscriptions are provisioned in a
**Remnawave** panel; users connect with the **Happ** app.

Flow: `top up balance (TON) → buy a plan from balance → get subscription link → import into Happ`.

## Tariffs

| Plan      | Duration | Price  |
|-----------|----------|--------|
| Пробный   | 1 day    | free (once per user) |
| Неделя    | 7 days   | 150 ₽  |
| Месяц     | 30 days  | 229 ₽  |
| 90 дней   | 90 days  | 450 ₽  |
| Год       | 360 days | 890 ₽  |

Prices live in `src/constants/plans.js` (in kopecks).

## What it does

- 👤 Profile: balance, subscription status, days left, subscription link
- 💳 Top up balance in TON (fiat-priced in RUB, paid in TON), auto-credited
- 🛒 Buy / extend a plan from balance (atomic, no double-spend)
- 🎁 Free 1-day trial, once per user
- 🔁 Auto-extend: buying again adds days on top of the current expiry
- ⏳ Daily expiry reminders + auto-disable of expired accounts
- 🧾 Idempotent payments: webhook + reconciliation poll can't double-credit

## Project structure

```
src/
  config/        env loading + validation
  constants/     plans, callback tokens
  utils/         logger, money (kopecks), pending-input state
  db/            mongoose connection + User / Payment models
  services/      PanelService (Remnawave), CryptoPayService, UserService,
                 PaymentService, SubscriptionService   ← business logic
  bot/           bot wiring, texts, keyboards, middlewares, commands, callbacks
  web/           express server: /health + CryptoPay webhook
  jobs/          cron: reconcile payments + expiry sweep
  index.js       entrypoint
scripts/check-panel.js   connectivity smoke-test
```

## 1. Prerequisites (what you need to obtain)

1. **Bot token** — from @BotFather.
2. **MongoDB URI** — MongoDB Atlas → *Connect* → *Drivers*.
3. **Remnawave panel** running with at least one working node, and:
   - an **API token**: panel → *Settings → API Tokens*;
   - an **internal squad** containing your node — copy its **UUID**
     (panel → *Internal Squads*). This is `REMNAWAVE_SQUAD_UUID`.
4. **CryptoPay token** — @CryptoBot → *Crypto Pay → Create App* → API token.
5. A **public URL** for this service (Render provides one).

## 2. Configure

```bash
cp .env.example .env
# fill in every empty value in .env
```

## 3. Install & smoke-test

```bash
npm install
npm run check     # verifies CryptoPay token + Remnawave URL/token before going live
```

You want all three checks to print `OK`.

## 4. Run

```bash
npm start
```

The bot uses **long polling**, and an HTTP server runs in parallel for the
CryptoPay webhook and `/health`.

## 5. Connect the CryptoPay webhook

In @CryptoBot → your app → **Webhooks**, set the URL to:

```
<PUBLIC_URL><CRYPTO_PAY_WEBHOOK_PATH>
e.g.  https://austra-vpn-bot.onrender.com/webhook/cryptopay
```

Enable the **invoice_paid** update. Signatures are verified automatically.
Even if a webhook is missed, the reconcile job (every 10 min) credits paid
invoices, so payments are never lost.

## 6. Deploy on Render

1. Push this repo to GitHub.
2. Render → **New → Web Service** → pick the repo (or use `render.yaml`).
3. Build: `npm install` · Start: `npm start` · Health check path: `/health`.
4. Add every variable from `.env` in **Environment**.
5. After the first deploy, set `PUBLIC_URL` to the service URL and add the
   CryptoPay webhook (step 5).

> Use an **always-on** instance. Render's free tier sleeps on inactivity,
> which pauses the bot's long polling.

## Notes

- **Money** is integer kopecks everywhere; only formatted to ₽ at the edges.
- **Panel field names**: this targets the Remnawave v2 REST API. If your panel
  version differs, the only file to adjust is `src/services/PanelService.js`
  (check your panel's Swagger at `<REMNAWAVE_BASE_URL>/docs`). The most likely
  field to verify is `activeInternalSquads` in `createUser`.
- **Subscription link** is one link covering all servers in the squad; users
  import it into Happ.
- Designed for a single instance. The custom-amount input state is in-memory;
  if you scale horizontally, move `utils/pendingInput.js` to a shared store.
