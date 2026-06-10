import { texts } from '../texts.js';
import { keyboards } from '../keyboards.js';
import { PLANS } from '../../constants/plans.js';
import { userService } from '../../services/UserService.js';

async function showMenu(ctx) {
  const user = ctx.dbUser;
  await ctx.reply(texts.menu(user), { parse_mode: 'HTML', reply_markup: keyboards.mainMenu(user) });
}

async function showProfile(ctx) {
  const user = await userService.getByTelegramId(ctx.from.id);
  await ctx.reply(texts.profile(user), { parse_mode: 'HTML', reply_markup: keyboards.profile(user) });
}

async function showBuy(ctx) {
  const user = await userService.getByTelegramId(ctx.from.id);
  await ctx.reply(texts.buyMenu(user, PLANS), { parse_mode: 'HTML', reply_markup: keyboards.plans(PLANS, user) });
}

export function registerStart(bot) {
  bot.command('start', showMenu);
  bot.command('profile', showProfile);
  bot.command('buy', showBuy);
  bot.command('help', (ctx) => ctx.reply(texts.help(), { parse_mode: 'HTML', reply_markup: keyboards.back() }));
}
