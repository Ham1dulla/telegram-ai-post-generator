import { InlineKeyboard } from "grammy";
import { config } from "../config/env.js";
import { postsRepo } from "../db/repositories.js";
import { t } from "../i18n/index.js";
import { escapeHtml } from "../utils/text.js";
import { clampPage } from "../utils/validate.js";
import { historyKeyboard } from "./keyboards.js";
import { formatPostText, sendPostMessage, styleLabel } from "./generation.js";

function shortStyleLabel(userId, style) {
  return styleLabel(userId, style).replace(/<[^>]*>/g, "");
}

function renderHistoryText(userId, { posts, page, totalPages, favoritesOnly, total }) {
  const header = favoritesOnly ? t(userId, "favorites_title") : t(userId, "history_title", total);
  const parts = [header];

  posts.forEach((post, i) => {
    const status = post.is_published
      ? t(userId, "published_status").replace(/<[^>]*>/g, "")
      : t(userId, "not_published_status").replace(/<[^>]*>/g, "");
    const favMark = post.favorite ? "⭐" : "";
    parts.push(
      `<b>${(page - 1) * config.historyPageSize + i + 1}. 🎯 ${escapeHtml(post.topic)}</b>\n` +
        `${shortStyleLabel(userId, post.style)} • ${status} ${favMark}\n` +
        `🕐 ${escapeHtml(post.created_at || "")}`
    );
  });

  parts.push(t(userId, "history_page", page, totalPages));
  return parts.join("\n\n");
}

/**
 * Tarix sahifasini ko'rsatadi (yangi pagination tizimi).
 * @param {object} ctx - grammY konteksti
 * @param {number} userId
 * @param {{page?: number, favoritesOnly?: boolean}} [options]
 */
export async function renderHistory(ctx, userId, { page = 1, favoritesOnly = false } = {}) {
  const pageSize = config.historyPageSize;
  const total = favoritesOnly ? postsRepo.countFavorites(userId) : postsRepo.count(userId);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = clampPage(page, totalPages);
  const offset = (safePage - 1) * pageSize;

  if (total === 0) {
    const keyboard = new InlineKeyboard().text(t(userId, "new_topic_btn"), "new_topic");
    const message = favoritesOnly ? t(userId, "no_favorites") : t(userId, "no_history");
    await ctx.reply(message, { parse_mode: "HTML", reply_markup: keyboard });
    return;
  }

  const posts = favoritesOnly
    ? postsRepo.getFavoritesPage(userId, pageSize, offset)
    : postsRepo.getPage(userId, pageSize, offset);

  const text = renderHistoryText(userId, { posts, page: safePage, totalPages, favoritesOnly, total });
  const keyboard = historyKeyboard(userId, { posts, page: safePage, totalPages, favoritesOnly });

  await ctx.reply(text, { parse_mode: "HTML", reply_markup: keyboard });
}

/** Postni to'liq ko'rinishda amallar tugmalari bilan yuboradi. */
export async function viewPost(ctx, userId, postId) {
  const post = postsRepo.getById(userId, postId);
  if (!post) {
    await ctx.reply(t(userId, "post_not_found"), { parse_mode: "HTML" });
    return;
  }
  await sendPostMessage(ctx, userId, post);
}
