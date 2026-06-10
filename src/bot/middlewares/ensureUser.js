import { userService } from '../../services/UserService.js';

/**
 * Attaches the local DB user to ctx.dbUser for every update from a real user.
 * Handlers that mutate the balance should re-read via userService to get a
 * fresh snapshot.
 */
export async function ensureUser(ctx, next) {
  if (ctx.from && !ctx.from.is_bot) {
    ctx.dbUser = await userService.getOrCreate(ctx.from);
  }
  await next();
}
