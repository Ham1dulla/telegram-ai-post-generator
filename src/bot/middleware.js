import { usersRepo } from "../db/repositories.js";
import { t } from "../i18n/index.js";
import { logger } from "../utils/logger.js";

/**
 * Global middleware:
 * 1. Foydalanuvchini users jadvaliga ro'yxatga oladi (statistika + broadcast uchun).
 * 2. Ban qilingan foydalanuvchilarning barcha buyruq/matn/callback ishlarini bloklaydi.
 */
export function registerUserMiddleware(bot) {
  bot.use(async (ctx, next) => {
    const from = ctx.from;
    if (!from) return next();

    const userId = from.id;

    try {
      usersRepo.register(userId, {
        firstName: from.first_name,
        username: from.username,
      });
    } catch (error) {
      logger.warn(`Foydalanuvchini ro'yxatga olishda xatolik (${userId}):`, error.message);
    }

    // Ban qilingan foydalanuvchi — hech qanday buyruq ishlatolmaydi
    if (usersRepo.isBanned(userId)) {
      try {
        if (ctx.callbackQuery) {
          await ctx.answerCallbackQuery({ text: "🚫", show_alert: true });
        } else {
          await ctx.reply(t(userId, "admin_banned"), { parse_mode: "HTML" });
        }
      } catch {
        logger.debug("Ban xabarini yuborib bo'lmadi");
      }
      return;
    }

    return next();
  });
}
