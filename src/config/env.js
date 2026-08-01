import dotenv from "dotenv";

dotenv.config();

const REQUIRED_ENV = [
  {
    key: "TELEGRAM_BOT_TOKEN",
    hint: "🔑 Telegram BotFather dan oling: https://t.me/BotFather",
  },
  {
    key: "GROQ_API_KEY",
    hint: "🔑 Groq konsolida oling: https://console.groq.com/keys",
  },
];

const SUPPORTED_LANGS = ["uz", "en", "ru"];

function fail(message) {
  console.error("");
  console.error("═".repeat(54));
  console.error("❌ MUHIM KONFIGURATSIYA XATOSI");
  console.error("═".repeat(54));
  console.error(message);
  console.error("📄 .env.example faylidan nusxa oling va kerakli qiymatlarni kiriting:");
  console.error("   cp .env.example .env");
  console.error("═".repeat(54));
  console.error("");
  process.exit(1);
}

for (const { key, hint } of REQUIRED_ENV) {
  if (!process.env[key] || !String(process.env[key]).trim()) {
    fail(`❌ ${key} .env faylida topilmadi yoki bo'sh!\n${hint}`);
  }
}

const defaultLang = process.env.DEFAULT_LANG || "uz";

/** ADMIN_IDS dan vergul bilan ajratilgan Telegram ID larni o'qiydi. */
function parseAdminIds(raw) {
  if (!raw || !String(raw).trim()) return [];
  const ids = String(raw)
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
  if (ids.length === 0) {
    console.warn(
      "⚠️ ADMIN_IDS noto'g'ri formatda (vergul bilan ajratilgan raqamlar kutiladi). Admin buyruqlar o'chirilgan."
    );
  }
  return ids;
}

const adminIds = parseAdminIds(process.env.ADMIN_IDS);

if (adminIds.length === 0) {
  console.warn("⚠️ ADMIN_IDS .env faylida topilmadi. /admin, /stats, /users, /broadcast, /ban, /unban o'chirilgan.");
  console.warn("   Masalan: ADMIN_IDS=123456789,987654321");
}

export const config = Object.freeze({
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN,
  groqApiKey: process.env.GROQ_API_KEY,
  defaultLang: SUPPORTED_LANGS.includes(defaultLang) ? defaultLang : "uz",
  databasePath: process.env.DATABASE_PATH || "./posts.db",
  port: Number(process.env.PORT) || 8000,
  historyPageSize: Math.max(3, Number(process.env.HISTORY_PAGE_SIZE) || 5),
  maxTopicLength: Math.max(50, Number(process.env.MAX_TOPIC_LENGTH) || 400),
  maxAudienceLength: 60,
  /** Ruxsat etilgan administrator Telegram ID lari (ADMIN_IDS dan). */
  adminIds: Object.freeze(adminIds),
});
