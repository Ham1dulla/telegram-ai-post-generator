import { InputFile } from "grammy";
import { config } from "../config/env.js";
import { postsRepo, settingsRepo } from "../db/repositories.js";
import { getLang, LANGUAGES, t } from "../i18n/index.js";
import { postsToMarkdown } from "../utils/export.js";
import { logger } from "../utils/logger.js";
import { sanitizeText } from "../utils/text.js";
import { LENGTH_OPTIONS, TONE_OPTIONS, AUDIENCE_OPTIONS, parseScheduleTime } from "../utils/validate.js";
import { handleAdminPendingText } from "./admin.js";
import {
  getSettingsOrDefault,
  settingsPanelText,
} from "./commands.js";
import {
  generateAndSendPosts,
  generateHooks,
  generateHashtags,
  rewritePost,
  schedulePostForTime,
  sendPostAsMarkdown,
  styleLabel,
  tryRemoveKeyboard,
} from "./generation.js";
import { renderHistory, viewPost } from "./history.js";
import {
  audiencePickerKeyboard,
  confirmDeleteAllKeyboard,
  confirmDeleteKeyboard,
  lengthPickerKeyboard,
  scheduleSlotsKeyboard,
  settingsKeyboard,
  tonePickerKeyboard,
} from "./keyboards.js";
import { clearPendingAction, getPendingAction, setPendingAction } from "./state.js";

/** Post amallari va barcha inline tugmalar callback'larini ro'yxatdan o'tkazadi. */
export function registerCallbacks(bot) {
  // ─── Post amallari ──────────────────────────────────────────────────────

  bot.callbackQuery(/^publish:(\d+):(.+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const postId = Number(ctx.match[1]);
      const style = ctx.match[2];
      const ok = postsRepo.setPublished(userId, postId);

      await ctx.answerCallbackQuery({
        text: t(userId, "callback_publish", styleLabel(userId, style)),
        show_alert: false,
      });
      await tryRemoveKeyboard(ctx);

      if (ok) {
        await ctx.reply(t(userId, "publish_success", styleLabel(userId, style)), {
          parse_mode: "HTML",
        });
      } else {
        await ctx.reply(t(userId, "post_not_found"), { parse_mode: "HTML" });
      }
    } catch (error) {
      logger.error("Publish callback xatosi:", error);
    }
  });

  // ─── Rejalashtirish ─────────────────────────────────────────────────────

  bot.callbackQuery(/^sch:(\d+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const postId = Number(ctx.match[1]);
      await ctx.answerCallbackQuery({ text: t(userId, "schedule_btn"), show_alert: false });
      await ctx.editMessageReplyMarkup({
        reply_markup: scheduleSlotsKeyboard(userId, postId),
      });
    } catch (error) {
      logger.error("Schedule callback xatosi:", error);
    }
  });

  bot.callbackQuery(/^schset:(\d+):(\d{2}:\d{2})$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const postId = Number(ctx.match[1]);
      const when = parseScheduleTime(ctx.match[2]);
      if (when) {
        await schedulePostForTime(ctx, userId, postId, when);
        await tryRemoveKeyboard(ctx);
      }
    } catch (error) {
      logger.error("Schedule set callback xatosi:", error);
    }
  });

  bot.callbackQuery(/^schcust:(\d+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const postId = Number(ctx.match[1]);
      setPendingAction(userId, { type: "sch_custom", postId });
      await ctx.answerCallbackQuery({ text: "✏️", show_alert: false });
      await ctx.editMessageText(t(userId, "schedule_custom_prompt"), {
        parse_mode: "HTML",
      });
    } catch (error) {
      logger.error("Schedule custom callback xatosi:", error);
    }
  });

  bot.callbackQuery("cancel_sch", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await ctx.answerCallbackQuery({ text: t(userId, "cancel"), show_alert: false });
      await ctx.deleteMessage();
    } catch (error) {
      logger.error("Cancel schedule callback xatosi:", error);
    }
  });

  // ─── Postni qayta ishlash (rewrite / hooks / hashtags / fav / md) ───────

  bot.callbackQuery(/^rew:(\d+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const postId = Number(ctx.match[1]);
      await ctx.answerCallbackQuery({ text: t(userId, "rewrite_btn"), show_alert: false });
      await rewritePost(ctx, userId, postId);
    } catch (error) {
      logger.error("Rewrite callback xatosi:", error);
    }
  });

  bot.callbackQuery(/^hook:(\d+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const postId = Number(ctx.match[1]);
      await ctx.answerCallbackQuery({ text: t(userId, "hooks_btn"), show_alert: false });
      await generateHooks(ctx, userId, postId);
    } catch (error) {
      logger.error("Hooks callback xatosi:", error);
    }
  });

  bot.callbackQuery(/^tag:(\d+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const postId = Number(ctx.match[1]);
      await ctx.answerCallbackQuery({ text: t(userId, "tags_btn"), show_alert: false });
      await generateHashtags(ctx, userId, postId);
    } catch (error) {
      logger.error("Hashtags callback xatosi:", error);
    }
  });

  bot.callbackQuery(/^fav:(\d+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const postId = Number(ctx.match[1]);
      const next = postsRepo.toggleFavorite(userId, postId);
      await ctx.answerCallbackQuery({
        text: next ? t(userId, "fav_added") : t(userId, "fav_removed"),
        show_alert: false,
      });
      if (next === null) {
        await ctx.reply(t(userId, "post_not_found"), { parse_mode: "HTML" });
      }
    } catch (error) {
      logger.error("Favorite callback xatosi:", error);
    }
  });

  bot.callbackQuery(/^md:(\d+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const postId = Number(ctx.match[1]);
      const post = postsRepo.getById(userId, postId);
      if (!post) {
        await ctx.answerCallbackQuery({ text: t(userId, "post_not_found"), show_alert: true });
        return;
      }
      await ctx.answerCallbackQuery({ text: "📄", show_alert: false });
      await sendPostAsMarkdown(ctx, userId, post);
    } catch (error) {
      logger.error("Markdown callback xatosi:", error);
    }
  });

  // ─── Til ────────────────────────────────────────────────────────────────

  bot.callbackQuery(/^lang:(.+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    const selectedLang = ctx.match[1];
    try {
      if (!LANGUAGES[selectedLang]) {
        await ctx.answerCallbackQuery({
          text: t(userId, "callback_invalid_lang"),
          show_alert: true,
        });
        return;
      }

      settingsRepo.setLang(userId, selectedLang);
      await ctx.answerCallbackQuery({
        text: LANGUAGES[selectedLang].lang_selected,
        show_alert: false,
      });
      await tryRemoveKeyboard(ctx);
      await ctx.reply(
        `${LANGUAGES[selectedLang].flag} <b>${LANGUAGES[selectedLang].name}</b>\n\n${t(userId, "lang_selected")}`,
        { parse_mode: "HTML" }
      );
    } catch (error) {
      logger.error("Language callback xatosi:", error);
    }
  });

  // ─── Sozlamalar ─────────────────────────────────────────────────────────

  bot.callbackQuery("settings", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await ctx.answerCallbackQuery({ text: "⚙️", show_alert: false });
      await ctx.editMessageText(settingsPanelText(userId, getSettingsOrDefault(userId)), {
        parse_mode: "HTML",
        reply_markup: settingsKeyboard(userId),
      });
    } catch (error) {
      logger.error("Settings back callback xatosi:", error);
    }
  });

  bot.callbackQuery("set:length", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await ctx.answerCallbackQuery({ text: "📏", show_alert: false });
      await ctx.editMessageText(t(userId, "length_picker_title"), {
        parse_mode: "HTML",
        reply_markup: lengthPickerKeyboard(userId),
      });
    } catch (error) {
      logger.error("Length picker callback xatosi:", error);
    }
  });

  bot.callbackQuery("set:tone", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await ctx.answerCallbackQuery({ text: "🎭", show_alert: false });
      await ctx.editMessageText(t(userId, "tone_picker_title"), {
        parse_mode: "HTML",
        reply_markup: tonePickerKeyboard(userId),
      });
    } catch (error) {
      logger.error("Tone picker callback xatosi:", error);
    }
  });

  bot.callbackQuery("set:aud", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await ctx.answerCallbackQuery({ text: "👥", show_alert: false });
      await ctx.editMessageText(t(userId, "audience_picker_title"), {
        parse_mode: "HTML",
        reply_markup: audiencePickerKeyboard(userId),
      });
    } catch (error) {
      logger.error("Audience picker callback xatosi:", error);
    }
  });

  bot.callbackQuery(/^set:length:(.+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    const value = ctx.match[1];
    try {
      if (!LENGTH_OPTIONS.includes(value)) {
        await ctx.answerCallbackQuery({ text: t(userId, "invalid_input"), show_alert: true });
        return;
      }
      settingsRepo.setLength(userId, value);
      await ctx.answerCallbackQuery({
        text: `✅ ${t(userId, `length_${value}`)}`,
        show_alert: false,
      });
      await ctx.editMessageText(settingsPanelText(userId, getSettingsOrDefault(userId)), {
        parse_mode: "HTML",
        reply_markup: settingsKeyboard(userId),
      });
    } catch (error) {
      logger.error("Length set callback xatosi:", error);
    }
  });

  bot.callbackQuery(/^set:tone:(.+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    const value = ctx.match[1];
    try {
      if (!TONE_OPTIONS.includes(value)) {
        await ctx.answerCallbackQuery({ text: t(userId, "invalid_input"), show_alert: true });
        return;
      }
      settingsRepo.setTone(userId, value);
      await ctx.answerCallbackQuery({
        text: `✅ ${t(userId, `tone_${value}`)}`,
        show_alert: false,
      });
      await ctx.editMessageText(settingsPanelText(userId, getSettingsOrDefault(userId)), {
        parse_mode: "HTML",
        reply_markup: settingsKeyboard(userId),
      });
    } catch (error) {
      logger.error("Tone set callback xatosi:", error);
    }
  });

  bot.callbackQuery(/^set:aud:(.+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    const value = ctx.match[1];
    try {
      if (value === "custom") {
        setPendingAction(userId, { type: "aud_custom" });
        await ctx.answerCallbackQuery({ text: "✏️", show_alert: false });
        await ctx.editMessageText(t(userId, "audience_custom_prompt"), {
          parse_mode: "HTML",
        });
        return;
      }
      if (value === "clear") {
        settingsRepo.setAudience(userId, null);
        await ctx.answerCallbackQuery({
          text: t(userId, "audience_cleared"),
          show_alert: false,
        });
        await ctx.editMessageText(settingsPanelText(userId, getSettingsOrDefault(userId)), {
          parse_mode: "HTML",
          reply_markup: settingsKeyboard(userId),
        });
        return;
      }
      if (!AUDIENCE_OPTIONS.includes(value)) {
        await ctx.answerCallbackQuery({ text: t(userId, "invalid_input"), show_alert: true });
        return;
      }
      settingsRepo.setAudience(userId, value);
      await ctx.answerCallbackQuery({
        text: `✅ ${t(userId, `aud_${value}`)}`,
        show_alert: false,
      });
      await ctx.editMessageText(settingsPanelText(userId, getSettingsOrDefault(userId)), {
        parse_mode: "HTML",
        reply_markup: settingsKeyboard(userId),
      });
    } catch (error) {
      logger.error("Audience set callback xatosi:", error);
    }
  });

  // ─── Boshqaruv paneli ───────────────────────────────────────────────────

  bot.callbackQuery("regenerate", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await ctx.answerCallbackQuery({ text: t(userId, "callback_regenerate"), show_alert: false });
      await tryRemoveKeyboard(ctx);
      await ctx.reply(t(userId, "regenerate_prompt"), { parse_mode: "HTML" });
    } catch (error) {
      logger.error("Regenerate callback xatosi:", error);
    }
  });

  bot.callbackQuery("regenerate_demo", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await ctx.answerCallbackQuery({ text: t(userId, "callback_new_topic_demo"), show_alert: false });
      await tryRemoveKeyboard(ctx);
      await ctx.reply(t(userId, "new_topic_prompt"), { parse_mode: "HTML" });
    } catch (error) {
      logger.error("Regenerate demo callback xatosi:", error);
    }
  });

  bot.callbackQuery("new_topic", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await ctx.answerCallbackQuery({ text: t(userId, "callback_new_topic"), show_alert: false });
      await tryRemoveKeyboard(ctx);
      await ctx.reply(t(userId, "new_topic_prompt"), { parse_mode: "HTML" });
    } catch (error) {
      logger.error("New topic callback xatosi:", error);
    }
  });

  bot.callbackQuery("close", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await ctx.answerCallbackQuery({ text: t(userId, "closed"), show_alert: false });
      await ctx.deleteMessage();
    } catch (error) {
      logger.error("Close callback xatosi:", error);
    }
  });

  // ─── Tarix ──────────────────────────────────────────────────────────────

  bot.callbackQuery(/^(hist|favlist):page:(\d+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const page = Number(ctx.match[2]);
      const favoritesOnly = ctx.match[1] === "favlist";
      await renderHistory(ctx, userId, { page, favoritesOnly });
    } catch (error) {
      logger.error("History page callback xatosi:", error);
    }
  });

  bot.callbackQuery(/^hist:view:(\d+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const postId = Number(ctx.match[1]);
      await ctx.answerCallbackQuery({ text: t(userId, "view_btn"), show_alert: false });
      await viewPost(ctx, userId, postId);
    } catch (error) {
      logger.error("History view callback xatosi:", error);
    }
  });

  bot.callbackQuery(/^hist:fav:(\d+):(\d+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const postId = Number(ctx.match[1]);
      const page = Number(ctx.match[2]);
      const next = postsRepo.toggleFavorite(userId, postId);
      await ctx.answerCallbackQuery({
        text: next ? t(userId, "fav_added") : t(userId, "fav_removed"),
        show_alert: false,
      });
      await renderHistory(ctx, userId, { page });
    } catch (error) {
      logger.error("History favorite callback xatosi:", error);
    }
  });

  bot.callbackQuery(/^hist:del:(\d+):(\d+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const postId = Number(ctx.match[1]);
      const page = Number(ctx.match[2]);
      await ctx.answerCallbackQuery({
        text: t(userId, "delete_single_confirm"),
        show_alert: false,
      });
      await ctx.editMessageReplyMarkup({
        reply_markup: confirmDeleteKeyboard(postId, page),
      });
    } catch (error) {
      logger.error("History delete callback xatosi:", error);
    }
  });

  bot.callbackQuery(/^hist:delc:(\d+):(\d+)$/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const postId = Number(ctx.match[1]);
      const page = Number(ctx.match[2]);
      postsRepo.deleteOne(userId, postId);
      await ctx.answerCallbackQuery({ text: t(userId, "deleted"), show_alert: false });
      await ctx.deleteMessage();
      await renderHistory(ctx, userId, { page });
    } catch (error) {
      logger.error("History delete confirm callback xatosi:", error);
    }
  });

  bot.callbackQuery("hist:delall", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await ctx.answerCallbackQuery({
        text: t(userId, "callback_delete_all"),
        show_alert: false,
      });
      await ctx.editMessageReplyMarkup({ reply_markup: confirmDeleteAllKeyboard() });
    } catch (error) {
      logger.error("History delete all callback xatosi:", error);
    }
  });

  bot.callbackQuery("hist:delallc", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      postsRepo.deleteAll(userId);
      await ctx.answerCallbackQuery({ text: t(userId, "deleted"), show_alert: false });
      await ctx.deleteMessage();
      await renderHistory(ctx, userId, { page: 1 });
    } catch (error) {
      logger.error("History delete all confirm callback xatosi:", error);
    }
  });

  bot.callbackQuery("hist:close", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await ctx.answerCallbackQuery({ text: t(userId, "closed"), show_alert: false });
      await ctx.deleteMessage();
    } catch (error) {
      logger.error("History close callback xatosi:", error);
    }
  });

  bot.callbackQuery("history_cancel", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await ctx.answerCallbackQuery({ text: t(userId, "cancel"), show_alert: false });
    } catch (error) {
      logger.error("History cancel callback xatosi:", error);
    }
  });

  // ─── Favoritlar va eksport ──────────────────────────────────────────────

  bot.callbackQuery("favorites", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await ctx.answerCallbackQuery({ text: "⭐", show_alert: false });
      await renderHistory(ctx, userId, { page: 1, favoritesOnly: true });
    } catch (error) {
      logger.error("Favorites callback xatosi:", error);
    }
  });

  bot.callbackQuery("export", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const posts = postsRepo.getAll(userId);
      if (posts.length === 0) {
        await ctx.answerCallbackQuery({ text: t(userId, "export_none"), show_alert: true });
        return;
      }
      await ctx.answerCallbackQuery({ text: "📄", show_alert: false });
      const markdown = postsToMarkdown(posts, getLang(userId));
      const file = new InputFile(Buffer.from(markdown, "utf-8"), "posts-export.md");
      await ctx.replyWithDocument(file, { caption: t(userId, "export_sent") });
    } catch (error) {
      logger.error("Export callback xatosi:", error);
    }
  });

  // ─── Matnli xabarlar (kutilayotgan holat + post generatsiyasi) ───────────

  bot.on("message:text", async (ctx) => {
    const userId = ctx.from?.id || 0;
    const text = ctx.message.text;

    const pending = getPendingAction(userId);
    if (pending) {
      // Admin kutilayotgan holatlari (ban/unban/broadcast)
      if (await handleAdminPendingText(ctx, userId, pending, text)) return;

      clearPendingAction(userId);

      if (pending.type === "sch_custom") {
        const when = parseScheduleTime(text);
        if (!when) {
          setPendingAction(userId, pending);
          await ctx.reply(t(userId, "schedule_invalid_time"), { parse_mode: "HTML" });
          return;
        }
        await schedulePostForTime(ctx, userId, pending.postId, when);
        return;
      }

      if (pending.type === "aud_custom") {
        const value = sanitizeText(text, config.maxAudienceLength);
        settingsRepo.setAudience(userId, value);
        await ctx.reply(t(userId, "audience_set", value), { parse_mode: "HTML" });
        return;
      }
    }

    await generateAndSendPosts(ctx, userId, text);
  });

  // ─── Noma'lum callback'lar ──────────────────────────────────────────────

  bot.callbackQuery(/.*/, async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await ctx.answerCallbackQuery({
        text: t(userId, "callback_unknown"),
        show_alert: true,
      });
    } catch {
      logger.debug("Noma'lum callback javobini yuborib bo'lmadi");
    }
  });
}
