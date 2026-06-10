import { CB } from '../../constants/callbacks.js';
import { texts } from '../texts.js';
import { keyboards } from '../keyboards.js';
import { editView } from '../render.js';
import { userService } from '../../services/UserService.js';

export function registerMenu(bot) {
  bot.callbackQuery(CB.MENU, async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await userService.getByTelegramId(ctx.from.id);
    await editView(ctx, texts.menu(user), keyboards.mainMenu(user));
  });

  bot.callbackQuery(CB.PROFILE, async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await userService.getByTelegramId(ctx.from.id);
    await editView(ctx, texts.profile(user), keyboards.profile(user));
  });

  bot.callbackQuery(CB.HELP, async (ctx) => {
    await ctx.answerCallbackQuery();
    await editView(ctx, texts.help(), keyboards.back());
  });

  bot.callbackQuery(CB.SUB_LINK, async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = await userService.getByTelegramId(ctx.from.id);
    await editView(ctx, texts.subLink(user), keyboards.profile(user));
  });
}
