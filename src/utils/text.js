// Matn bilan ishlash uchun umumiy yordamchi funksiyalar

export function escapeHtml(text) {
  if (text == null) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Boshqaruv belgilarini olib tashlaydi, bo'shliqlarni ixchamlaydi va uzunlikni cheklaydi. */
export function sanitizeText(text, maxLength = 500) {
  if (text == null) return "";
  let s = String(text);
  // NUL, boshqaruv va formatlash belgilarini olib tashlash (yangi qatorlarni saqlab)
  s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E]/g, "");
  s = s.replace(/\r\n?/g, "\n");
  s = s.replace(/[ \t]+/g, " ");
  s = s.replace(/\n{3,}/g, "\n\n");
  s = s.trim();
  if (maxLength > 0 && s.length > maxLength) {
    s = s.slice(0, maxLength).trimEnd() + "…";
  }
  return s;
}

/** AI javobidagi ```json ... ``` qoplamalarini olib tashlaydi. */
export function stripJsonFences(text) {
  if (!text) return "";
  return String(text)
    .replace(/```(?:json)?\s*/gi, "")
    .replace(/```/g, "")
    .trim();
}

/** HTML teglarini olib tashlab, oddiy matn qaytaradi (Markdown eksport uchun). */
export function stripHtml(text) {
  if (text == null) return "";
  return String(text).replace(/<[^>]*>/g, "").trim();
}
