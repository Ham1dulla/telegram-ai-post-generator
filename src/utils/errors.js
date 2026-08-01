const RETRYABLE_PATTERN =
  /(rate limit|too many requests|overloaded|high demand|service unavailable|timeout|timed out|etimedout|econnreset|econnrefused|enotfound|socket|fetch failed|fetch|network|server error|try again later)/i;

/** Groq/OpenAI xatosi qayta urinishga arziydiganmi? (429, 5xx yoki tarmoq xatolari) */
export function isRetryableGroqError(error) {
  const status = Number(error?.status || error?.status_code || 0);
  if (status === 429 || (status >= 500 && status <= 599)) return true;
  return RETRYABLE_PATTERN.test(String(error?.message || ""));
}

/** Telegram API xatosi qayta urinishga arziydiganmi? (tarmoq xatolari) */
export function isRetryableTelegramError(error) {
  const msg = `${error?.message || ""} ${error?.error?.message || ""}`;
  return (
    error?.error?.type === "system" ||
    /(ECONNRESET|ETIMEDOUT|ECONNREFUSED|ENOTFOUND|EPIPE|socket|timeout|fetch|network)/i.test(msg)
  );
}
