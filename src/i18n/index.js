import { config } from "../config/env.js";
import { settingsRepo } from "../db/repositories.js";
import { LANGUAGES } from "./strings.js";

export { LANGUAGES };

/** Foydalanuvchining tilini bazadan oladi (topilmasa — standart til). */
export function getLang(userId) {
  try {
    const row = settingsRepo.get(userId);
    return row?.lang || config.defaultLang;
  } catch {
    return config.defaultLang;
  }
}

/** Foydalanuvchi tilida matn qaytaradi: t(userId, "key", arg1, arg2...) */
export function t(userId, key, ...args) {
  return tLang(getLang(userId), key, ...args);
}

/** Berilgan til bo'yicha matn qaytaradi (tilsiz kontekstlar uchun). */
export function tLang(lang, key, ...args) {
  const strings = LANGUAGES[lang] || LANGUAGES[config.defaultLang];
  const value = strings[key];
  if (typeof value === "function") return value(...args);
  return value ?? key;
}

/** Xatolik turiga qarab foydalanuvchiga chiroyli xabar qaytaradi. */
export function getErrorMessage(userId, error) {
  const msg = String(error?.message || "").toLowerCase();
  const status = Number(error?.status || error?.status_code || error?.code || 0);

  if (status === 503 || /(503|service unavailable|high demand|overloaded)/.test(msg)) {
    return t(userId, "error_service_unavailable");
  }
  if (status === 429 || /(429|too many requests|rate limit)/.test(msg)) {
    return t(userId, "error_rate_limit");
  }
  if (status === 401 || status === 403 || /(api key|unauthorized|forbidden)/.test(msg)) {
    return t(userId, "error_api_key");
  }
  if (status === 404 || /(not found|model)/.test(msg)) {
    return t(userId, "error_model_not_found");
  }
  if (/(timeout|etimedout|fetch|network|econnrefused)/.test(msg)) {
    return t(userId, "error_network");
  }
  if (/(parse|json|tahlil)/.test(msg)) {
    return t(userId, "error_parse");
  }
  if (/(bo'sh javob|empty|no content)/.test(msg)) {
    return t(userId, "error_empty_response");
  }
  return t(userId, "error_unknown");
}
