import { InlineKeyboard } from "grammy";
import { config } from "../config/env.js";
import { usersRepo } from "../db/repositories.js";
import { t } from "../i18n/index.js";
import { logger } from "../utils/logger.js";
import { setPendingAction, clearPendingAction } from "./state.js";

// ─── Ruxsat ───────────────────────────────────────────────────────────────────

/** Foydalanuvchi administrator ekanligini tekshiradi (ADMIN_IDS). */
export function isAdmin(userId) {
  return Number.isInteger(userId) && config.adminIds.includes(userId);
}

/** Admin bo'lmagan foydalanuvchini to'xtatadi (false qaytsa — ruxsat yo'q). */
export function ensureAdmin(ctx, userId) {
  if (!isAdmin(userId)) {
    ctx.reply(t(userId, "admin_not_authorized"), { parse_mode: "HTML" }).catch(() => {});
    return false;
  }
  return true;
}

// ─── Admin klaviaturasi ───────────────────────────────────────────────────────

export function adminMenuKeyboard(userId) {
  return new InlineKeyboard()
    .text(t(userId, "admin_stats_btn"), "admin:stats")
    .text(t(userId, "admin_users_btn"), "admin:users")
    .row()
    .text(t(userId, "admin_broadcast_btn"), "admin:broadcast")
    .row()
    .text(t(userId, "admin_ban_btn"), "admin:ban")
    .text(t(userId, "admin_unban_btn"), "admin:unban")
    .row()
    .text(t(userId, "admin_close_btn"), "admin:close");
}

// ─── Yordamchi funksiyalar ────────────────────────────────────────────────────

/** ISO vaqtdan beri kun boshini qaytaradi (SQLite date('now') bilan solishtirish uchun). */
function todayStartIso() {
  return new Date().toISOString().slice(0, 10);
}

/** "1d 2s 3m 4s" ko'rinishidagi uptime matni. */
export function formatUptime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const parts = [];
  if (d > 0) parts.push(`${d}k`);
  if (h > 0) parts.push(`${h}s`);
  if (m > 0) parts.push(`${m}m`);
  parts.push(`${sec}s`);
  return parts.join(" ");
}

/** /stats uchun ma'lumotlarni yig'adi. */
export function collectStats() {
  const now = new Date();
  const today = todayStartIso();
  const weekAgo = new Date(now.getTime() - 7 * 86400 * 1000).toISOString().slice(0, 10);

  return {
    totalUsers: usersRepo.countAll(),
    totalPosts: usersRepo.countPosts(),
    postsToday: usersRepo.countPostsSince(today),
    publishedPosts: usersRepo.countPublishedPosts(),
    scheduledPosts: usersRepo.countScheduledPosts(),
    bannedUsers: usersRepo.countBanned(),
    uptime: formatUptime(process.uptime()),
  };
}

/** /users uchun ma'lumotlarni yig'adi. */
export function collectUsersStats() {
  const now = new Date();
  const today = todayStartIso();
  const weekAgo = new Date(now.getTime() - 7 * 86400 * 1000).toISOString().slice(0, 10);

  return {
    total: usersRepo.countAll(),
    today: usersRepo.countSince(today),
    week: usersRepo.countSince(weekAgo),
  };
}

/** Bitta foydalanuvchiga xabar yuboradi (HTML → oddiy matn fallback bilan). */
async function sendBroadcastMessage(ctx, targetId, text) {
  try {
    await ctx.api.sendMessage(targetId, text, { parse_mode: "HTML" });
    return true;
  } catch (error) {
    const msg = String(error?.message || "") + " " + String(error?.error?.message || "");

    // Matnda HTMLga mos kelmaydigan belgilar (<, >, &) bo'lsa — oddiy matn sifatida qayta urinamiz
    if (msg.includes("can't parse entities")) {
      try {
        await ctx.api.sendMessage(targetId, text);
        return true;
      } catch {
        return false;
      }
    }

    // Botni bloklagan yoki o'chirgan foydalanuvchilar (tizimli — debug log)
    if (
      msg.includes("bot was blocked") ||
      msg.includes("chat not found") ||
      msg.includes("Forbidden")
    ) {
      logger.debug(`Broadcast: ${targetId} xabarni qabul qila olmaydi`);
    }
    return false;
  }
}

/** Broadcast — barcha foydalanuvchilarga xabar yuboradi va yakuniy hisobot qaytaradi. */
async function runBroadcast(ctx, adminId, text) {
  // Telegram xabar limiti (4096 belgi) — butun broadcast ishdan chiqmasligi uchun
  if (text.length > 4096) {
    await ctx.reply(t(adminId, "admin_broadcast_too_long", text.length), { parse_mode: "HTML" });
    return;
  }

  const userIds = usersRepo.getAllIds();

  if (userIds.length === 0) {
    await ctx.reply(t(adminId, "admin_broadcast_no_users"), { parse_mode: "HTML" });
    return;
  }

  const progressMsg = await ctx.reply(t(adminId, "admin_broadcast_start", userIds.length), {
    parse_mode: "HTML",
  });

  let sent = 0;
  let failed = 0;
  const total = userIds.length;
  const DELAY_MS = 40; // flood xavfini kamaytirish uchun yuborishlar orasidagi pauza
  const PROGRESS_EVERY = 10;

  try {
    for (let i = 0; i < userIds.length; i++) {
      const targetId = userIds[i];
      const ok = await sendBroadcastMessage(ctx, targetId, text);
      if (ok) {
        sent += 1;
      } else {
        failed += 1;
      }

      if ((i + 1) % PROGRESS_EVERY === 0) {
        try {
          await ctx.api.editMessageText(
            ctx.chat.id,
            progressMsg.message_id,
            t(adminId, "admin_broadcast_progress", sent, total),
            { parse_mode: "HTML" }
          );
        } catch {
          logger.debug("Broadcast progress xabarini yangilab bo'lmadi");
        }
      }

      await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
    }
  } catch (error) {
    logger.error("Broadcast xatosi:", error);
  }

  try {
    await ctx.api.editMessageText(
      ctx.chat.id,
      progressMsg.message_id,
      t(adminId, "admin_broadcast_done", { sent, failed, total }),
      { parse_mode: "HTML" }
    );
  } catch {
    // Progress xabarini yangilab bo'lmasa — yangi xabar yuboramiz
    await ctx.reply(t(adminId, "admin_broadcast_done", { sent, failed, total }), {
      parse_mode: "HTML",
    });
  }
}

/** /ban va /unban uchun umumiy logika. */
async function handleBanUnban(ctx, adminId, targetId, action) {
  if (!Number.isInteger(targetId) || targetId <= 0) {
    await ctx.reply(t(adminId, action === "ban" ? "admin_ban_invalid" : "admin_unban_invalid"), {
      parse_mode: "HTML",
    });
    return;
  }

  if (action === "ban" && isAdmin(targetId)) {
    await ctx.reply(t(adminId, "admin_ban_cannot_admin"), { parse_mode: "HTML" });
    return;
  }

  const user = usersRepo.get(targetId);
  const name = user?.first_name || user?.username || null;

  if (action === "ban") {
    if (usersRepo.isBanned(targetId)) {
      await ctx.reply(t(adminId, "admin_ban_already", targetId), { parse_mode: "HTML" });
      return;
    }
    usersRepo.register(targetId, { firstName: name, username: user?.username });
    usersRepo.ban(targetId);
    await ctx.reply(t(adminId, "admin_ban_success", targetId, name), { parse_mode: "HTML" });
    logger.success(`🚫 Admin ${adminId} foydalanuvchini ban qildi: ${targetId}`);
  } else {
    if (!usersRepo.isBanned(targetId)) {
      await ctx.reply(t(adminId, "admin_unban_not_banned", targetId), { parse_mode: "HTML" });
      return;
    }
    usersRepo.unban(targetId);
    await ctx.reply(t(adminId, "admin_unban_success", targetId, name), { parse_mode: "HTML" });
    logger.success(`✅ Admin ${adminId} foydalanuvchini bandan chiqardi: ${targetId}`);
  }
}

// ─── Admin buyruqlarini ro'yxatdan o'tkazish ──────────────────────────────────

export function registerAdminCommands(bot) {
  // ─── /admin ─────────────────────────────────────────────────────────────
  bot.command("admin", async (ctx) => {
    const userId = ctx.from?.id || 0;
    if (!ensureAdmin(ctx, userId)) return;

    await ctx.reply(t(userId, "admin_menu_title"), {
      parse_mode: "HTML",
      reply_markup: adminMenuKeyboard(userId),
    });
  });

  // ─── /stats ─────────────────────────────────────────────────────────────
  bot.command("stats", async (ctx) => {
    const userId = ctx.from?.id || 0;
    if (!ensureAdmin(ctx, userId)) return;

    try {
      await ctx.reply(t(userId, "admin_stats", collectStats()), { parse_mode: "HTML" });
    } catch (error) {
      logger.error("Stats xatosi:", error);
      await ctx.reply(t(userId, "error_generic"), { parse_mode: "HTML" });
    }
  });

  // ─── /users ─────────────────────────────────────────────────────────────
  bot.command("users", async (ctx) => {
    const userId = ctx.from?.id || 0;
    if (!ensureAdmin(ctx, userId)) return;

    try {
      await ctx.reply(t(userId, "admin_users", collectUsersStats()), { parse_mode: "HTML" });
    } catch (error) {
      logger.error("Users xatosi:", error);
      await ctx.reply(t(userId, "error_generic"), { parse_mode: "HTML" });
    }
  });

  // ─── /broadcast ─────────────────────────────────────────────────────────
  bot.command("broadcast", async (ctx) => {
    const userId = ctx.from?.id || 0;
    if (!ensureAdmin(ctx, userId)) return;

    const text = ctx.message?.text?.replace(/^\/broadcast(@\w+)?\s*/i, "").trim();
    if (text) {
      await runBroadcast(ctx, userId, text);
      return;
    }

    // Xabarni keyingi yuborilgan matndan olamiz
    setPendingAction(userId, { type: "broadcast" });
    await ctx.reply(t(userId, "admin_broadcast_prompt"), { parse_mode: "HTML" });
  });

  // ─── /ban <user_id> ─────────────────────────────────────────────────────
  bot.command("ban", async (ctx) => {
    const userId = ctx.from?.id || 0;
    if (!ensureAdmin(ctx, userId)) return;

    const raw = ctx.match || ctx.message?.text?.replace(/^\/ban(@\w+)?\s*/i, "").trim();
    const targetId = raw ? Number(raw) : NaN;

    if (raw && Number.isInteger(targetId) && targetId > 0) {
      await handleBanUnban(ctx, userId, targetId, "ban");
      return;
    }

    setPendingAction(userId, { type: "admin_ban" });
    await ctx.reply(t(userId, "admin_ban_usage"), { parse_mode: "HTML" });
  });

  // ─── /unban <user_id> ───────────────────────────────────────────────────
  bot.command("unban", async (ctx) => {
    const userId = ctx.from?.id || 0;
    if (!ensureAdmin(ctx, userId)) return;

    const raw = ctx.match || ctx.message?.text?.replace(/^\/unban(@\w+)?\s*/i, "").trim();
    const targetId = raw ? Number(raw) : NaN;

    if (raw && Number.isInteger(targetId) && targetId > 0) {
      await handleBanUnban(ctx, userId, targetId, "unban");
      return;
    }

    setPendingAction(userId, { type: "admin_unban" });
    await ctx.reply(t(userId, "admin_unban_usage"), { parse_mode: "HTML" });
  });

  // ─── Admin callback tugmalari ───────────────────────────────────────────
  bot.callbackQuery(/^admin:(.+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    if (!isAdmin(userId)) {
      await ctx.answerCallbackQuery({
        text: "❌ You are not authorized.",
        show_alert: true,
      });
      return;
    }

    const action = ctx.match[1];
    try {
      switch (action) {
        case "stats":
          await ctx.answerCallbackQuery({ text: "📊", show_alert: false });
          await ctx.editMessageText(t(userId, "admin_stats", collectStats()), {
            parse_mode: "HTML",
            reply_markup: adminMenuKeyboard(userId),
          });
          break;
        case "users":
          await ctx.answerCallbackQuery({ text: "👥", show_alert: false });
          await ctx.editMessageText(t(userId, "admin_users", collectUsersStats()), {
            parse_mode: "HTML",
            reply_markup: adminMenuKeyboard(userId),
          });
          break;
        case "broadcast":
          setPendingAction(userId, { type: "broadcast" });
          await ctx.answerCallbackQuery({ text: "📣", show_alert: false });
          await ctx.editMessageText(t(userId, "admin_broadcast_prompt"), {
            parse_mode: "HTML",
            reply_markup: adminMenuKeyboard(userId),
          });
          break;
        case "ban":
          setPendingAction(userId, { type: "admin_ban" });
          await ctx.answerCallbackQuery({ text: "🚫", show_alert: false });
          await ctx.editMessageText(t(userId, "admin_ban_usage"), {
            parse_mode: "HTML",
            reply_markup: adminMenuKeyboard(userId),
          });
          break;
        case "unban":
          setPendingAction(userId, { type: "admin_unban" });
          await ctx.answerCallbackQuery({ text: "✅", show_alert: false });
          await ctx.editMessageText(t(userId, "admin_unban_usage"), {
            parse_mode: "HTML",
            reply_markup: adminMenuKeyboard(userId),
          });
          break;
        case "close":
          await ctx.answerCallbackQuery({ text: t(userId, "closed"), show_alert: false });
          await ctx.deleteMessage();
          break;
        default:
          await ctx.answerCallbackQuery({ text: "❌", show_alert: false });
      }
    } catch (error) {
      logger.error("Admin callback xatosi:", error);
    }
  });

  // ─── Admin matnli kutilayotgan holatlar (ban/unban/broadcast) ───────────
  // (asosiy matn handleri callbacks.js da; bu yerda faqat admin buyruqlari)
}

/** Kutilayotgan admin matnini qayta ishlaydi. true qaytsa — matn ishlatildi. */
export async function handleAdminPendingText(ctx, userId, pending, text) {
  // Himoya: admin bo'lmagan foydalanuvchi admin holatlarini ishga tushira olmaydi
  if (!isAdmin(userId)) return false;

  if (pending.type === "admin_ban") {
    clearPendingAction(userId);
    const targetId = Number(text.trim());
    if (!Number.isInteger(targetId) || targetId <= 0) {
      await ctx.reply(t(userId, "admin_ban_invalid"), { parse_mode: "HTML" });
      return true;
    }
    await handleBanUnban(ctx, userId, targetId, "ban");
    return true;
  }

  if (pending.type === "admin_unban") {
    clearPendingAction(userId);
    const targetId = Number(text.trim());
    if (!Number.isInteger(targetId) || targetId <= 0) {
      await ctx.reply(t(userId, "admin_unban_invalid"), { parse_mode: "HTML" });
      return true;
    }
    await handleBanUnban(ctx, userId, targetId, "unban");
    return true;
  }

  if (pending.type === "broadcast") {
    clearPendingAction(userId);
    await runBroadcast(ctx, userId, text);
    return true;
  }

  return false;
}
