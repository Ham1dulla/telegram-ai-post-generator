import { config } from "../config/env.js";
import { sanitizeText } from "./text.js";

export const LENGTH_OPTIONS = ["short", "medium", "long"];
export const TONE_OPTIONS = ["standard", "professional", "friendly", "funny", "luxury"];
export const AUDIENCE_OPTIONS = [
  "general",
  "students",
  "business",
  "developers",
  "women",
  "youth",
  "parents",
];

/**
 * Foydalanuvchi yuborgan mavzuni tekshiradi va tozalaydi.
 * @returns {{ok: true, topic: string} | {ok: false, reason: "empty" | "too_long"}}
 */
export function parseTopic(raw) {
  if (typeof raw !== "string") return { ok: false, reason: "empty" };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, reason: "empty" };
  if (trimmed.length > config.maxTopicLength) return { ok: false, reason: "too_long" };
  return { ok: true, topic: sanitizeText(trimmed, config.maxTopicLength) };
}

/**
 * "HH:MM" yoki "tomorrow HH:MM" formatidagi vaqtni Date ga aylantiradi.
 * Vaqt allaqachon o'tgan bo'lsa, ertangi kunga qo'yiladi.
 * @returns {Date | null}
 */
export function parseScheduleTime(raw) {
  if (typeof raw !== "string") return null;
  const match = raw.trim().match(/^(tomorrow\s+)?([01]?\d|2[0-3]):([0-5]\d)$/i);
  if (!match) return null;
  const hours = Number(match[2]);
  const minutes = Number(match[3]);
  return nextOccurrence(hours, minutes, Boolean(match[1]));
}

/** Berilgan soat:daqiqa uchun keyingi keladigan vaqtni hisoblaydi (bugun o'tgan bo'lsa — ertaga). */
export function nextOccurrence(hours, minutes, forceTomorrow = false) {
  const now = new Date();
  const when = new Date(now);
  when.setHours(hours, minutes, 0, 0);
  if (forceTomorrow || when.getTime() <= now.getTime()) {
    when.setDate(when.getDate() + 1);
  }
  return when;
}

/** Callback data dan olingan ID ni xavfsiz integer sifatida qaytaradi. */
export function parsePositiveId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function clampPage(page, totalPages) {
  if (!Number.isInteger(page) || page < 1) return 1;
  return Math.min(page, totalPages);
}

export function isOneOf(value, allowed) {
  return typeof value === "string" && allowed.includes(value);
}
