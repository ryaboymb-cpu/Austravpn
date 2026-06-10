import { InlineKeyboard } from 'grammy';
import { CB } from '../constants/callbacks.js';
import { formatRub } from '../utils/money.js';

export const keyboards = {
  mainMenu(user) {
    const kb = new InlineKeyboard()
      .text('👤 Профиль', CB.PROFILE)
      .text('🛒 Купить', CB.BUY)
      .row()
      .text('💳 Пополнить баланс', CB.TOPUP)
      .row();
    if (user.subscriptionUrl) kb.text('🔗 Моя ссылка (Happ)', CB.SUB_LINK).row();
    kb.text('❓ Помощь', CB.HELP);
    return kb;
  },

  profile(user) {
    const kb = new InlineKeyboard()
      .text('🛒 Купить / продлить', CB.BUY)
      .row()
      .text('💳 Пополнить', CB.TOPUP)
      .row();
    if (user.subscriptionUrl) {
      kb.url('🚀 Открыть подписку', user.subscriptionUrl).row();
      kb.text('🔗 Показать ссылку', CB.SUB_LINK).row();
    }
    kb.text('⬅️ Назад', CB.MENU);
    return kb;
  },

  plans(plans, user) {
    const kb = new InlineKeyboard();
    const trial = plans.find((p) => p.isTrial);
    if (trial && !user.trialUsed) {
      kb.text(`🎁 ${trial.title} — бесплатно`, `${CB.BUY_PLAN}:${trial.id}`).row();
    }
    for (const plan of plans.filter((p) => !p.isTrial)) {
      kb.text(`${plan.title} · ${plan.days}д · ${formatRub(plan.priceKopecks)}`, `${CB.BUY_PLAN}:${plan.id}`).row();
    }
    kb.text('⬅️ Назад', CB.MENU);
    return kb;
  },

  buyConfirm(plan, enough) {
    const kb = new InlineKeyboard();
    if (enough) kb.text('✅ Оплатить с баланса', `${CB.BUY_CONFIRM}:${plan.id}`).row();
    else kb.text('💳 Пополнить баланс', CB.TOPUP).row();
    kb.text('⬅️ К тарифам', CB.BUY);
    return kb;
  },

  topupAmounts(presetsRub) {
    const kb = new InlineKeyboard();
    let count = 0;
    for (const rub of presetsRub) {
      kb.text(`${rub} ₽`, `${CB.TOPUP_AMOUNT}:${rub}`);
      if (++count % 2 === 0) kb.row();
    }
    if (count % 2 !== 0) kb.row();
    kb.text('✍️ Другая сумма', CB.TOPUP_CUSTOM).row();
    kb.text('⬅️ Назад', CB.MENU);
    return kb;
  },

  invoice(payUrl, invoiceId) {
    return new InlineKeyboard()
      .url('💎 Оплатить в TON', payUrl)
      .row()
      .text('🔄 Проверить оплату', `${CB.TOPUP_CHECK}:${invoiceId}`)
      .row()
      .text('⬅️ Назад', CB.TOPUP);
  },

  afterPurchase(user) {
    const kb = new InlineKeyboard();
    if (user.subscriptionUrl) kb.url('🚀 Открыть в Happ', user.subscriptionUrl).row();
    kb.text('👤 Профиль', CB.PROFILE).text('⬅️ Меню', CB.MENU);
    return kb;
  },

  back(to = CB.MENU) {
    return new InlineKeyboard().text('⬅️ Назад', to);
  },
};
