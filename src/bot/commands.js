import { InlineKeyboard, InputFile } from "grammy";
import { config } from "../config/env.js";
import { postsRepo, settingsRepo } from "../db/repositories.js";
import { LANGUAGES, getLang, t } from "../i18n/index.js";
import { postsToMarkdown } from "../utils/export.js";
import { logger } from "../utils/logger.js";
import { escapeHtml } from "../utils/text.js";
import { parseTopic } from "../utils/validate.js";
import { generateAndSendPosts } from "./generation.js";
import { renderHistory } from "./history.js";
import {
  mainMenuKeyboard,
  languageKeyboard,
  settingsKeyboard,
} from "./keyboards.js";

export function getSettingsOrDefault(userId) {
  return settingsRepo.get(userId) || { post_length: "medium", tone: "standard", audience: null };
}

function settingsSummary(userId, settings) {
  const lengthLabel = t(userId, `length_${settings.post_length || "medium"}`);
  const toneLabel = t(userId, `tone_${settings.tone || "standard"}`);
  const audienceLabel = settings.audience ? escapeHtml(settings.audience) : t(userId, "aud_general");
  return t(userId, "settings_current", lengthLabel, toneLabel, audienceLabel);
}

export function settingsPanelText(userId, settings) {
  return t(userId, "settings_title").replace("{settings}", settingsSummary(userId, settings));
}

export function registerCommands(bot) {
  // ─── /start ─────────────────────────────────────────────────────────────
  bot.command("start", async (ctx) => {
    const userId = ctx.from?.id || 0;
    await ctx.reply(t(userId, "welcome"), {
      parse_mode: "HTML",
      reply_markup: mainMenuKeyboard(userId),
    });
  });

  // ─── /post <mavzu> ───────────────────────────────────────────────────────
  bot.command("post", async (ctx) => {
    const userId = ctx.from?.id || 0;
    const rawTopic = ctx.message?.text?.replace(/^\/post(@\w+)?\s*/i, "").trim();
    const parsed = parseTopic(rawTopic);

    if (!parsed.ok) {
      if (parsed.reason === "too_long") {
        await ctx.reply(t(userId, "topic_too_long", config.maxTopicLength), { parse_mode: "HTML" });
        return;
      }
      const keyboard = new InlineKeyboard().text(t(userId, "new_topic_btn"), "new_topic");
      await ctx.reply(t(userId, "post_hint", "/post Motivatsiya haqida"), {
        parse_mode: "HTML",
        reply_markup: keyboard,
      });
      return;
    }

    await generateAndSendPosts(ctx, userId, parsed.topic);
  });

  // ─── /history ────────────────────────────────────────────────────────────
  bot.command("history", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await renderHistory(ctx, userId, { page: 1 });
    } catch (error) {
      logger.error("History xatosi:", error);
      await ctx.reply(t(userId, "error_generic"), { parse_mode: "HTML" });
    }
  });

  // ─── /favorites ──────────────────────────────────────────────────────────
  bot.command("favorites", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      await renderHistory(ctx, userId, { page: 1, favoritesOnly: true });
    } catch (error) {
      logger.error("Favorites xatosi:", error);
      await ctx.reply(t(userId, "error_generic"), { parse_mode: "HTML" });
    }
  });

  // ─── /settings ───────────────────────────────────────────────────────────
  bot.command("settings", async (ctx) => {
    const userId = ctx.from?.id || 0;
    const settings = getSettingsOrDefault(userId);
    await ctx.reply(settingsPanelText(userId, settings), {
      parse_mode: "HTML",
      reply_markup: settingsKeyboard(userId),
    });
  });

  // ─── /language ───────────────────────────────────────────────────────────
  bot.command("language", async (ctx) => {
    const userId = ctx.from?.id || 0;
    const currentLang = getLang(userId);
    const langName = LANGUAGES[currentLang]?.name || "O'zbekcha";
    const flag = LANGUAGES[currentLang]?.flag || "🇺🇿";

    const header =
      currentLang === "uz"
        ? `<b>🌐 Tilni tanlang</b>`
        : currentLang === "ru"
          ? `<b>🌐 Выберите язык</b>`
          : `<b>🌐 Choose language</b>`;
    const current =
      currentLang === "uz"
        ? `Joriy til: ${flag} ${langName}`
        : currentLang === "ru"
          ? `Текущий язык: ${flag} ${langName}`
          : `Current language: ${flag} ${langName}`;
    const prompt =
      currentLang === "uz"
        ? `👇 Kerakli tilni tanlang:`
        : currentLang === "ru"
          ? `👇 Выберите нужный язык:`
          : `👇 Select the desired language:`;

    await ctx.reply(`${header}\n\n${current}\n\n${prompt}`, {
      parse_mode: "HTML",
      reply_markup: languageKeyboard(userId, currentLang),
    });
  });

  // ─── /help ───────────────────────────────────────────────────────────────
  bot.command("help", async (ctx) => {
    const userId = ctx.from?.id || 0;
    await ctx.reply(t(userId, "help_text"), { parse_mode: "HTML" });
  });

  // ─── /export ─────────────────────────────────────────────────────────────
  bot.command("export", async (ctx) => {
    const userId = ctx.from?.id || 0;
    try {
      const posts = postsRepo.getAll(userId);
      if (posts.length === 0) {
        await ctx.reply(t(userId, "export_none"), { parse_mode: "HTML" });
        return;
      }
      const lang = getLang(userId);
      const markdown = postsToMarkdown(posts, lang);
      const file = new InputFile(Buffer.from(markdown, "utf-8"), "posts-export.md");
      await ctx.replyWithDocument(file, { caption: t(userId, "export_sent") });
    } catch (error) {
      logger.error("Export xatosi:", error);
      await ctx.reply(t(userId, "error_generic"), { parse_mode: "HTML" });
    }
  });
}
