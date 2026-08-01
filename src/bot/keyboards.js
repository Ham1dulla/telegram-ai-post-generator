import { InlineKeyboard } from "grammy";
import { t } from "../i18n/index.js";
import { LENGTH_OPTIONS, TONE_OPTIONS, AUDIENCE_OPTIONS } from "../utils/validate.js";

export const SCHEDULE_SLOTS = ["08:00", "12:00", "15:00", "18:00", "21:00"];

/** /start menyusi */
export function mainMenuKeyboard(userId) {
  return new InlineKeyboard()
    .text(t(userId, "new_topic_btn"), "new_topic")
    .text(t(userId, "regenerate_btn"), "regenerate_demo");
}

/** Post ostidagi amallar tugmalari */
export function postActionKeyboard(userId, post) {
  return new InlineKeyboard()
    .text(t(userId, "publish_btn"), `publish:${post.id}:${post.style}`)
    .text(t(userId, "schedule_btn"), `sch:${post.id}`)
    .row()
    .text(t(userId, "rewrite_btn"), `rew:${post.id}`)
    .text(t(userId, "hooks_btn"), `hook:${post.id}`)
    .text(t(userId, "tags_btn"), `tag:${post.id}`)
    .row()
    .text(t(userId, "fav_btn"), `fav:${post.id}`)
    .text(t(userId, "export_btn"), `md:${post.id}`);
}

/** Generatsiyadan so'nggi boshqaruv paneli */
export function controlKeyboard(userId) {
  return new InlineKeyboard()
    .text(t(userId, "regenerate_btn"), "regenerate")
    .text(t(userId, "new_topic_btn"), "new_topic")
    .text(t(userId, "close_btn"), "close");
}

/** Til tanlash klaviaturasi */
export function languageKeyboard(userId, currentLang) {
  return new InlineKeyboard()
    .text(`🇺🇿 O'zbekcha ${currentLang === "uz" ? "✅" : ""}`, "lang:uz")
    .text(`🇬🇧 English ${currentLang === "en" ? "✅" : ""}`, "lang:en")
    .row()
    .text(`🇷🇺 Русский ${currentLang === "ru" ? "✅" : ""}`, "lang:ru");
}

// ─── Sozlamalar ───────────────────────────────────────────────────────────────

export function settingsKeyboard(userId) {
  return new InlineKeyboard()
    .text(t(userId, "length_btn"), "set:length")
    .text(t(userId, "tone_btn"), "set:tone")
    .row()
    .text(t(userId, "audience_btn"), "set:audience")
    .text(t(userId, "close_btn"), "close");
}

export function lengthPickerKeyboard(userId) {
  const kb = new InlineKeyboard();
  for (const value of LENGTH_OPTIONS) {
    kb.text(t(userId, `length_${value}`), `set:length:${value}`);
  }
  return kb.row().text(t(userId, "back_btn"), "settings");
}

export function tonePickerKeyboard(userId) {
  const kb = new InlineKeyboard();
  TONE_OPTIONS.forEach((value, i) => {
    if (i > 0 && i % 2 === 0) kb.row();
    kb.text(t(userId, `tone_${value}`), `set:tone:${value}`);
  });
  return kb.row().text(t(userId, "back_btn"), "settings");
}

export function audiencePickerKeyboard(userId) {
  const kb = new InlineKeyboard();
  AUDIENCE_OPTIONS.forEach((value, i) => {
    if (i > 0 && i % 2 === 0) kb.row();
    kb.text(t(userId, `aud_${value}`), `set:aud:${value}`);
  });
  kb.row()
    .text(t(userId, "aud_custom_btn"), "set:aud:custom")
    .text(t(userId, "aud_clear_btn"), "set:aud:clear")
    .row()
    .text(t(userId, "back_btn"), "settings");
  return kb;
}

// ─── Rejalashtirish ────────────────────────────────────────────────────────────

export function scheduleSlotsKeyboard(userId, postId) {
  const kb = new InlineKeyboard();
  SCHEDULE_SLOTS.forEach((slot, i) => {
    if (i > 0 && i % 3 === 0) kb.row();
    kb.text(slot, `schset:${postId}:${slot}`);
  });
  kb.row()
    .text(t(userId, "schedule_custom_btn"), `schcust:${postId}`)
    .text(t(userId, "cancel"), "cancel_sch");
  return kb;
}

// ─── Tarix ────────────────────────────────────────────────────────────────────

/**
 * Tarix sahifasi uchun klaviatura.
 * @param {{posts: object[], page: number, totalPages: number, favoritesOnly: boolean}} opts
 */
export function historyKeyboard(userId, { posts, page, totalPages, favoritesOnly }) {
  const kb = new InlineKeyboard();
  const navPrefix = favoritesOnly ? "favlist" : "hist";

  for (const post of posts) {
    const favMark = post.favorite ? "⭐" : "☆";
    kb.text("👁", `hist:view:${post.id}`)
      .text(favMark, `hist:fav:${post.id}:${page}`)
      .text("🗑️", `hist:del:${post.id}:${page}`)
      .row();
  }

  if (page > 1) kb.text(t(userId, "history_prev"), `${navPrefix}:page:${page - 1}`);
  kb.text(t(userId, "export_all_btn"), "export");
  if (page < totalPages) kb.text(t(userId, "history_next"), `${navPrefix}:page:${page + 1}`);
  kb.row();

  kb.text(t(userId, "favorites_btn"), favoritesOnly ? "hist:page:1" : "favorites")
    .text(t(userId, "delete_all_btn"), "hist:delall")
    .text(t(userId, "close_btn"), "hist:close");

  return kb;
}

export function confirmDeleteKeyboard(postId, page) {
  return new InlineKeyboard()
    .text("🗑️ ✅", `hist:delc:${postId}:${page}`)
    .text("❌", "history_cancel");
}

export function confirmDeleteAllKeyboard() {
  return new InlineKeyboard()
    .text("🗑️ ✅", "hist:delallc")
    .text("❌", "history_cancel");
}
