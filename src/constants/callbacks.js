// Short tokens because Telegram callback_data is limited to 64 bytes.
// Parametrized actions use the form "<token>:<param>" (e.g. "buyplan:month").
export const CB = {
  MENU: 'menu',
  PROFILE: 'profile',
  HELP: 'help',
  SUB_LINK: 'sublink',

  BUY: 'buy',
  BUY_PLAN: 'buyplan', // buyplan:<planId>
  BUY_CONFIRM: 'buyok', // buyok:<planId>

  TOPUP: 'topup',
  TOPUP_AMOUNT: 'topamt', // topamt:<rub>
  TOPUP_CUSTOM: 'topcustom',
  TOPUP_CHECK: 'topcheck', // topcheck:<invoiceId>
};
