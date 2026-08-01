import { InputFile } from "grammy";
import { callAI } from "../ai/client.js";
import {
  buildGenerationPrompt,
  buildHooksPrompt,
  buildHashtagsPrompt,
  buildRewritePrompt,
} from "../ai/prompts.js";
import { parsePosts, parseSinglePost, parseHooks, parseHashtags } from "../ai/response.js";
import { postsRepo, settingsRepo } from "../db/repositories.js";
import { getErrorMessage, getLang, t } from "../i18n/index.js";
import { escapeHtml, sanitizeText } from "../utils/text.js";
import { postToMarkdown } from "../utils/export.js";
import { logger } from "../utils/logger.js";
import { postActionKeyboard, controlKeyboard } from "./keyboards.js";

/** Uslub uchun mahalliylashtirilgan label */
export function styleLabel(userId, style) {
  return style === "professional"
    ? t(userId, "professional_label")
    : t(userId, "storytelling_label");
}

export async function tryDeleteMessage(ctx, chatId, messageId) {
  if (!messageId) return;
  try {
    await ctx.api.deleteMessage(chatId, messageId);
  } catch {
    logger.debug("Xabarni o'chirib bo'lmadi (allaqachon o'chirilgan bo'lishi mumkin)");
  }
}

export async function tryRemoveKeyboard(ctx) {
  try {
    await ctx.editMessageReplyMarkup({ reply_markup: null });
  } catch {
    logger.debug("Tugmalarni olib tashlab bo'lmadi");
  }
}

/** Postni chiroyli HTML formatda yig'adi. */
export function formatPostText(userId, post, { includeMeta = false } = {}) {
  const parts = [styleLabel(userId, post.style)];

  if (includeMeta) {
    const status = post.is_published
      ? t(userId, "published_status")
      : t(userId, "not_published_status");
    parts.push(`<b>🎯 Mavzu:</b> ${escapeHtml(post.topic)}`);
    parts.push(`<b>🕐 Yaratilgan:</b> ${escapeHtml(post.created_at || "")}`);
    parts.push(`<b>📊 Holat:</b> ${status}`);
    parts.push(`<b>⭐ Favorit:</b> ${post.favorite ? "✅" : "—"}`);
  }

  parts.push(`<b>🔥 HOOK:</b>\n${escapeHtml(post.hook)}`);
  parts.push(`<b>📝 CONTENT:</b>\n${escapeHtml(post.content)}`);
  parts.push(`<b>👇 CTA:</b>\n${escapeHtml(post.cta)}`);

  if (post.hashtags) {
    parts.push(`<b>🏷️ Hashtaglar:</b>\n${escapeHtml(post.hashtags)}`);
  }

  parts.push("─ • ───── • ─ • ───── • ─");
  return parts.join("\n\n");
}

/** Postni tugmalari bilan yuboradi. */
export async function sendPostMessage(ctx, userId, post) {
  const keyboard = postActionKeyboard(userId, post);
  await ctx.reply(formatPostText(userId, post), {
    parse_mode: "HTML",
    reply_markup: keyboard,
  });
}

/** Asosiy post generatsiya oqimi. */
export async function generateAndSendPosts(ctx, userId, topic, options = {}) {
  const lang = getLang(userId);
  const settings = settingsRepo.get(userId) || {};
  const length = options.length || settings.post_length || "medium";
  const tone = options.tone || settings.tone || "standard";
  const audience = options.audience || settings.audience || "";

  const prompt = buildGenerationPrompt({ lang, topic, length, tone, audience });
  const loadingMsg = await ctx.reply(t(userId, "loading", topic), { parse_mode: "HTML" });

  try {
    const { text, usedFallback } = await callAI({
      system: prompt.system,
      user: prompt.user,
      temperature: 0.85,
      maxTokens: length === "long" ? 3000 : length === "short" ? 1200 : 2000,
    });

    const posts = parsePosts(text);
    await tryDeleteMessage(ctx, ctx.chat.id, loadingMsg.message_id);

    for (const post of posts) {
      const postId = postsRepo.insert({
        userId,
        topic: sanitizeText(topic),
        style: post.style,
        hook: post.hook,
        content: post.content,
        cta: post.cta,
        lang,
      });
      await sendPostMessage(ctx, userId, { ...post, id: postId });
    }

    const fallbackNote = usedFallback ? t(userId, "fallback_note") : "";
    await ctx.reply(t(userId, "posts_ready", fallbackNote), {
      parse_mode: "HTML",
      reply_markup: controlKeyboard(userId),
    });
  } catch (error) {
    logger.error("Post generatsiya xatosi:", error);
    await tryDeleteMessage(ctx, ctx.chat.id, loadingMsg.message_id);
    const message = `${getErrorMessage(userId, error)}\n\n${t(userId, "error_retry")}`;
    await ctx.reply(message, { parse_mode: "HTML" });
  }
}

/** Postni qayta yozish oqimi. */
export async function rewritePost(ctx, userId, postId) {
  const post = postsRepo.getById(userId, postId);
  if (!post) {
    await ctx.reply(t(userId, "post_not_found"), { parse_mode: "HTML" });
    return;
  }

  const lang = post.lang || getLang(userId);
  const settings = settingsRepo.get(userId) || {};
  const prompt = buildRewritePrompt({
    lang,
    post,
    length: settings.post_length,
    tone: settings.tone,
    audience: settings.audience,
  });

  const loadingMsg = await ctx.reply(t(userId, "rewriting"), { parse_mode: "HTML" });

  try {
    const { text } = await callAI({
      system: prompt.system,
      user: prompt.user,
      temperature: 0.9,
      maxTokens: 2000,
    });
    const rewritten = parseSinglePost(text);

    const newId = postsRepo.insert({
      userId,
      topic: post.topic,
      style: post.style,
      hook: rewritten.hook,
      content: rewritten.content,
      cta: rewritten.cta,
      lang,
    });

    await tryDeleteMessage(ctx, ctx.chat.id, loadingMsg.message_id);
    await sendPostMessage(ctx, userId, { ...rewritten, id: newId, topic: post.topic });
  } catch (error) {
    logger.error("Post qayta yozish xatosi:", error);
    await tryDeleteMessage(ctx, ctx.chat.id, loadingMsg.message_id);
    const message = `${getErrorMessage(userId, error)}\n\n${t(userId, "error_retry")}`;
    await ctx.reply(message, { parse_mode: "HTML" });
  }
}

/** 5 ta yangi hook yaratish oqimi. */
export async function generateHooks(ctx, userId, postId) {
  const post = postsRepo.getById(userId, postId);
  if (!post) {
    await ctx.reply(t(userId, "post_not_found"), { parse_mode: "HTML" });
    return;
  }

  const lang = post.lang || getLang(userId);
  const prompt = buildHooksPrompt(lang, post);
  const loadingMsg = await ctx.reply(t(userId, "hooks_loading"), { parse_mode: "HTML" });

  try {
    const { text } = await callAI({
      system: prompt.system,
      user: prompt.user,
      temperature: 0.9,
      maxTokens: 1200,
    });
    const hooks = parseHooks(text);

    await tryDeleteMessage(ctx, ctx.chat.id, loadingMsg.message_id);

    const lines = hooks.map((hook, i) => `${i + 1}. ${escapeHtml(hook)}`).join("\n\n");
    await ctx.reply(`${t(userId, "hooks_title", post.topic)}\n\n${lines}`, {
      parse_mode: "HTML",
    });
  } catch (error) {
    logger.error("Hook generatsiya xatosi:", error);
    await tryDeleteMessage(ctx, ctx.chat.id, loadingMsg.message_id);
    const message = `${getErrorMessage(userId, error)}\n\n${t(userId, "error_retry")}`;
    await ctx.reply(message, { parse_mode: "HTML" });
  }
}

/** Hashtag yaratish oqimi. */
export async function generateHashtags(ctx, userId, postId) {
  const post = postsRepo.getById(userId, postId);
  if (!post) {
    await ctx.reply(t(userId, "post_not_found"), { parse_mode: "HTML" });
    return;
  }

  const lang = post.lang || getLang(userId);
  const prompt = buildHashtagsPrompt(lang, post);
  const loadingMsg = await ctx.reply(t(userId, "tags_loading"), { parse_mode: "HTML" });

  try {
    const { text } = await callAI({
      system: prompt.system,
      user: prompt.user,
      temperature: 0.7,
      maxTokens: 800,
    });
    const tags = parseHashtags(text);

    const hashtagsText = tags.map((tag) => `#${tag.replace(/^#/, "")}`).join(" ");
    postsRepo.setHashtags(userId, postId, hashtagsText);

    await tryDeleteMessage(ctx, ctx.chat.id, loadingMsg.message_id);
    await ctx.reply(`${t(userId, "tags_title", post.topic)}\n\n${escapeHtml(hashtagsText)}`, {
      parse_mode: "HTML",
    });
  } catch (error) {
    logger.error("Hashtag generatsiya xatosi:", error);
    await tryDeleteMessage(ctx, ctx.chat.id, loadingMsg.message_id);
    const message = `${getErrorMessage(userId, error)}\n\n${t(userId, "error_retry")}`;
    await ctx.reply(message, { parse_mode: "HTML" });
  }
}

/** Postni rejalashtirish (vaqt berilgan). @returns {Promise<boolean>} */
export async function schedulePostForTime(ctx, userId, postId, when) {
  const ok = postsRepo.setScheduled(userId, postId, when.toISOString());
  if (!ok) {
    await ctx.reply(t(userId, "post_not_found"), { parse_mode: "HTML" });
    return false;
  }
  await ctx.reply(t(userId, "schedule_set", when.toLocaleString()), { parse_mode: "HTML" });
  return true;
}

/** Bitta postni Markdown fayl sifatida yuboradi. */
export async function sendPostAsMarkdown(ctx, userId, post) {
  const lang = post.lang || getLang(userId);
  const markdown = postToMarkdown(post, lang);
  const file = new InputFile(Buffer.from(markdown, "utf-8"), `post-${post.id}.md`);
  await ctx.replyWithDocument(file, { caption: t(userId, "export_sent") });
}
