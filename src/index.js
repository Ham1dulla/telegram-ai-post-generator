import express from "express";
import { Bot, HttpError } from "grammy";
import { config } from "./config/env.js";
import { PRIMARY_MODEL, FALLBACK_MODEL } from "./config/models.js";
import { registerAdminCommands } from "./bot/admin.js";
import { registerCallbacks } from "./bot/callbacks.js";
import { registerCommands } from "./bot/commands.js";
import { registerUserMiddleware } from "./bot/middleware.js";
import { startScheduler } from "./bot/scheduler.js";
import { isRetryableTelegramError } from "./utils/errors.js";
import { logger } from "./utils/logger.js";

// ─── Bot sozlamalari ─────────────────────────────────────────────────────────

const bot = new Bot(config.telegramBotToken);

// ─── Telegram API retry/backoff transformeri ──────────────────────────────────

bot.api.config.use(async (prev, method, payload, signal) => {
  const MAX_RETRIES = 3;
  let lastError;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await prev(method, payload, signal);
    } catch (error) {
      lastError = error;

      const isRetryable =
        error instanceof HttpError || isRetryableTelegramError(error);

      if (!isRetryable || attempt === MAX_RETRIES) {
        if (attempt === MAX_RETRIES) {
          logger.warn(`⛔ ${method} uchun ${MAX_RETRIES} ta urinish tugadi: ${error.message}`);
        }
        throw error;
      }

      const delay = 1000 * 2 ** attempt; // 1s → 2s → 4s
      logger.warn(`🔄 ${method} uchun qayta urinish ${attempt + 1}/${MAX_RETRIES} (${delay}ms)...`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
});

// ─── Registratsiyalar ─────────────────────────────────────────────────────────

registerUserMiddleware(bot); // foydalanuvchi ro'yxati + ban tekshiruvi
registerCommands(bot); // /start /post /history /favorites /settings /language /help /export
registerAdminCommands(bot); // /admin /stats /users /broadcast /ban /unban
registerCallbacks(bot); // barcha inline tugmalar + matn handleri

bot.catch((error) => {
  logger.error("⚠️ Bot.catch ushladi:", error);
  if (error.error) {
    logger.error("Tafsilot:", error.error.message || error.error);
  }
});

startScheduler(); // rejalashtirilgan postlar

// ─── Express monitoring serveri ──────────────────────────────────────────────

const app = express();
app.use(express.json());

app.get("/", (_req, res) => {
  res.json({
    status: "ok",
    message: "🤖 Telegram AI Post Generator ishga tushgan!",
    timestamp: new Date().toISOString(),
  });
});

app.get("/health", (_req, res) => {
  res.json({
    status: "running",
    bot: "Telegram AI Post Generator",
    platform: "Grammy.js + Groq AI",
    model: PRIMARY_MODEL,
    fallbackModel: FALLBACK_MODEL,
    admins: config.adminIds.length,
    uptime: process.uptime(),
    memoryUsage: process.memoryUsage(),
  });
});

// Global xatolik tutuvchi middleware
app.use((err, _req, res, _next) => {
  logger.error("Express server xatolik:", err);
  res.status(500).json({
    status: "error",
    message: "Serverda kutilmagan xatolik yuz berdi.",
    timestamp: new Date().toISOString(),
  });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({
    status: "error",
    message: "So'ralgan sahifa topilmadi.",
    timestamp: new Date().toISOString(),
  });
});

const server = app.listen(config.port, () => {
  logger.success(`🌐 Express server http://localhost:${config.port} da ishga tushdi`);
  logger.info(`🔍 Health check: http://localhost:${config.port}/health`);
  logger.info(`🛡️ Adminlar soni: ${config.adminIds.length}`);
});

// ─── Botni ishga tushirish ────────────────────────────────────────────────────

bot.start({
  drop_pending_updates: true,
}).catch((err) => {
  const errorCode = err?.error_code || err?.error?.error_code || 0;
  const description = err?.description || err?.message || "";

  console.error("");
  console.error("═".repeat(50));
  console.error("❌ BOT START XATOLIK");
  console.error("═".repeat(50));

  if (errorCode === 401 || description.includes("Unauthorized")) {
    console.error("🔑 SABAB: TELEGRAM_BOT_TOKEN noto'g'ri yoki muddati o'tgan!");
    console.error("📌 Yangi token olish uchun: https://t.me/BotFather");
    console.error("📄 .env faylida TELEGRAM_BOT_TOKEN ni yangilang.");
  } else if (errorCode === 409 || description.includes("Conflict")) {
    console.error("🔄 SABAB: Bot boshqa joyda ishga tushirilgan! Konflikt.");
    console.error("💡 Boshqa server/bot instance ni to'xtating.");
  } else if (description.includes("ECONNREFUSED") || description.includes("ECONNRESET")) {
    console.error("🌐 SABAB: Telegram serveriga ulanishda xatolik.");
    console.error("💡 Internet aloqangizni tekshiring.");
  } else {
    console.error("❌ Noma'lum xatolik:", err);
  }

  console.error("═".repeat(50));
  console.error("");
  process.exit(1);
});

logger.success("🤖 Telegram AI Post Generator bot ishga tushdi!");
logger.info("🌐 Qo'llab-quvvatlanadigan tillar: O'zbekcha, English, Русский");
logger.info(`📦 SQLite ma'lumotlar bazasi: ${config.databasePath}`);

// ─── Graceful shutdown ───────────────────────────────────────────────────────

function gracefulShutdown(signal) {
  logger.info(`🛑 ${signal} signali qabul qilindi. Bot to'xtatilmoqda...`);

  server.close(() => {
    logger.success("✅ Express server to'xtatildi.");
  });

  bot.stop()
    .then(() => {
      logger.success("✅ Telegram bot to'xtatildi.");
      logger.info("👋 Xayr!");
      process.exit(0);
    })
    .catch((error) => {
      logger.error("❌ Bot stop xatolik:", error.message);
      process.exit(1);
    });

  // Agar 5 soniyada to'xtamasa, majburan to'xtatish
  setTimeout(() => {
    logger.error("⏰ Graceful shutdown timeout - majburan to'xtatilmoqda");
    process.exit(1);
  }, 5000);
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

// ─── Export ───────────────────────────────────────────────────────────────────

export { PRIMARY_MODEL, FALLBACK_MODEL };
export default app;
