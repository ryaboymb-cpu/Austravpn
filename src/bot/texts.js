import { config } from '../config/index.js';
import { formatRub } from '../utils/money.js';

const B = config.brand;

function fmtDate(date) {
  if (!date) return '—';
  return new Date(date).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Moscow',
  });
}

function daysLeft(date) {
  if (!date) return 0;
  return Math.max(0, Math.ceil((new Date(date).getTime() - Date.now()) / (24 * 60 * 60 * 1000)));
}

function isActive(user) {
  return Boolean(user.expireAt && daysLeft(user.expireAt) > 0);
}

export const texts = {
  menu(user) {
    const status = isActive(user)
      ? `✅ Подписка активна, осталось <b>${daysLeft(user.expireAt)} дн.</b>`
      : '⛔️ Активной подписки нет';
    return (
      `🛡 <b>${B} VPN</b>\n\n` +
      `Быстрое и стабильное подключение через приложение <b>Happ</b>.\n\n` +
      `💰 Баланс: <b>${formatRub(user.balanceKopecks)}</b>\n` +
      `${status}\n\n` +
      `Выберите действие 👇`
    );
  },

  profile(user) {
    const head =
      `👤 <b>Профиль</b>\n\n` +
      `🆔 ID: <code>${user.telegramId}</code>\n` +
      `💰 Баланс: <b>${formatRub(user.balanceKopecks)}</b>\n\n`;
    if (isActive(user)) {
      return (
        head +
        `✅ Подписка активна\n` +
        `📆 Действует до: <b>${fmtDate(user.expireAt)}</b> (МСК)\n` +
        `⏳ Осталось: <b>${daysLeft(user.expireAt)} дн.</b>`
      );
    }
    return head + '⛔️ Активной подписки нет';
  },

  buyMenu(user, plans) {
    const paid = plans
      .filter((p) => !p.isTrial)
      .map((p) => `• <b>${p.title}</b> (${p.days} дн.) — ${formatRub(p.priceKopecks)}`)
      .join('\n');
    const trial = plans.find((p) => p.isTrial);
    const trialLine = trial
      ? `\n🎁 <b>${trial.title}</b> — ${trial.days} дн. бесплатно${user.trialUsed ? ' (уже использован)' : ''}`
      : '';
    return (
      `🛒 <b>Тарифы ${B}</b>\n\n` +
      `${paid}${trialLine}\n\n` +
      `💰 Ваш баланс: <b>${formatRub(user.balanceKopecks)}</b>\n\n` +
      `Оплата списывается с баланса. Сначала пополните баланс, затем выберите тариф.`
    );
  },

  buyConfirm(plan, user) {
    const enough = user.balanceKopecks >= plan.priceKopecks;
    const head =
      `🛒 <b>${plan.title}</b>\n\n` +
      `📆 Срок: <b>${plan.days} дн.</b>\n` +
      `💵 Цена: <b>${formatRub(plan.priceKopecks)}</b>\n` +
      `💰 Баланс: <b>${formatRub(user.balanceKopecks)}</b>\n\n`;
    if (plan.isTrial) return head + 'Активировать пробный период?';
    return enough
      ? head + 'Списать с баланса и активировать?'
      : head +
          `❗️ Недостаточно средств. Не хватает <b>${formatRub(plan.priceKopecks - user.balanceKopecks)}</b>. ` +
          'Пополните баланс.';
  },

  topupMenu(user) {
    return (
      `💳 <b>Пополнение баланса</b>\n\n` +
      `Оплата криптовалютой <b>TON</b> через @CryptoBot. ` +
      `Сумма указывается в рублях — спишется эквивалент в TON по текущему курсу.\n\n` +
      `💰 Текущий баланс: <b>${formatRub(user.balanceKopecks)}</b>\n\n` +
      `Выберите сумму или введите свою 👇`
    );
  },

  topupCustomPrompt(minRub, maxRub) {
    return `✍️ Введите сумму пополнения в рублях (число от <b>${minRub}</b> до <b>${maxRub}</b>):`;
  },

  invoiceCreated(amountKopecks) {
    return (
      `🧾 Счёт на <b>${formatRub(amountKopecks)}</b> создан.\n\n` +
      `1. Нажмите «💎 Оплатить в TON».\n` +
      `2. Оплатите счёт в @CryptoBot.\n` +
      `3. Вернитесь и нажмите «🔄 Проверить оплату».\n\n` +
      `Баланс зачислится автоматически сразу после оплаты.`
    );
  },

  invalidAmount(minRub, maxRub) {
    return `❗️ Введите корректное число от ${minRub} до ${maxRub} рублей.`;
  },

  balanceCredited(amountKopecks) {
    return `✅ Баланс пополнен на <b>${formatRub(amountKopecks)}</b>. Спасибо!`;
  },

  purchaseSuccess(plan, expireAt, url) {
    return (
      `✅ <b>Подписка активна!</b>\n\n` +
      `📦 Тариф: <b>${plan.title}</b> (${plan.days} дн.)\n` +
      `📆 Действует до: <b>${fmtDate(expireAt)}</b> (МСК)\n\n` +
      `Ваша ссылка‑подписка для приложения <b>Happ</b>:\n` +
      `<code>${url || '—'}</code>\n\n` +
      `Откройте её кнопкой ниже или вставьте в Happ вручную.`
    );
  },

  trialSuccess(plan, expireAt, url) {
    return (
      `🎁 <b>Пробный период активирован!</b>\n\n` +
      `📆 Действует до: <b>${fmtDate(expireAt)}</b> (МСК)\n\n` +
      `Ссылка‑подписка для <b>Happ</b>:\n` +
      `<code>${url || '—'}</code>`
    );
  },

  subLink(user) {
    if (!user.subscriptionUrl) {
      return 'У вас пока нет активной подписки. Купите тариф, чтобы получить ссылку.';
    }
    return (
      `🔗 <b>Ваша ссылка‑подписка</b> (для Happ):\n\n` +
      `<code>${user.subscriptionUrl}</code>\n\n` +
      `Скопируйте её и добавьте в приложение Happ, либо откройте кнопкой ниже.`
    );
  },

  help() {
    return (
      `❓ <b>Помощь</b>\n\n` +
      `1️⃣ Установите приложение <b>Happ</b> (App Store / Google Play).\n` +
      `2️⃣ Пополните баланс в разделе «💳 Пополнить».\n` +
      `3️⃣ Купите тариф в разделе «🛒 Купить».\n` +
      `4️⃣ Скопируйте ссылку‑подписку из профиля и добавьте в Happ.\n\n` +
      `Подписка одна на все сервера ${B}.`
    );
  },

  expiryReminder(expireAt) {
    return (
      `⏳ <b>Подписка скоро закончится</b>\n\n` +
      `Ваша подписка ${B} истекает <b>${fmtDate(expireAt)}</b> (МСК).\n` +
      `Продлите её в разделе «🛒 Купить», чтобы не потерять доступ.`
    );
  },

  insufficientFunds() {
    return '❗️ Недостаточно средств на балансе. Пополните баланс и попробуйте снова.';
  },
  trialUsed() {
    return 'ℹ️ Пробный период уже был использован на вашем аккаунте.';
  },
  provisionFailed() {
    return '⚠️ Не удалось активировать подписку. Средства не списаны (или возвращены). Попробуйте позже.';
  },
  genericError() {
    return '⚠️ Произошла ошибка. Попробуйте ещё раз чуть позже.';
  },
};
