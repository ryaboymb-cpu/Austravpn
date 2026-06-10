/**
 * Edit the current message in place; fall back to sending a new message when
 * the original can't be edited (e.g. it was a plain text message, or it's
 * unchanged). Keeps the chat tidy during inline navigation.
 */
export async function editView(ctx, text, replyMarkup) {
  try {
    await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: replyMarkup });
  } catch {
    await ctx.reply(text, { parse_mode: 'HTML', reply_markup: replyMarkup });
  }
}
