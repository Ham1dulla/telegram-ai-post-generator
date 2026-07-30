import express from "express";
import bot, { PRIMARY_MODEL } from "./bot.js";

const PORT = process.env.PORT || 8000;

// ─── Express server ──────────────────────────────────────────────────────────

const app = express();

app.use(express.json());

// Health check endpoint
app.get("/", (_req, res) => {
  res.json({
    status: "ok",
    message: "🤖 Telegram AI Post Generator ishga tushgan!",
    timestamp: new Date().toISOString(),
  });
});

// Bot haqida ma'lumot
app.get("/health", (_req, res) => {
  res.json({
    status: "running",
    bot: "Telegram AI Post Generator",
    platform: "Grammy.js + Groq AI",
    model: PRIMARY_MODEL,
    uptime: process.uptime(),
    memoryUsage: process.memoryUsage(),
  });
});

// ─── Global xatolik tutuvchi middleware ───────────────────────────────────────

app.use((err, _req, res, _next) => {
  console.error("❌ Express server xatolik:", err.message || err);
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

// ─── Serverni ishga tushirish ────────────────────────────────────────────────

const server = app.listen(PORT, () => {
  console.log(`🌐 Express server http://localhost:${PORT} da ishga tushdi`);
  console.log(`🔍 Health check: http://localhost:${PORT}/health`);
});

// ─── Botni ishga tushirish ───────────────────────────────────────────────────

bot.start({
  drop_pending_updates: true,
}).catch((err) => {
  const errorCode = err?.error_code || err?.error?.error_code || 0;
  const description = err?.description || err?.message || "";

  console.error("");
  console.error("═" .repeat(50));
  console.error("❌ BOT START XATOLIK");
  console.error("═" .repeat(50));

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

  console.error("═" .repeat(50));
  console.error("");
  process.exit(1);
});

// ─── Graceful shutdown ───────────────────────────────────────────────────────

function gracefulShutdown(signal) {
  console.log(`\n🛑 ${signal} signali qabul qilindi. Bot to'xtatilmoqda...`);

  server.close(() => {
    console.log("✅ Express server to'xtatildi.");
  });

  bot.stop().then(() => {
    console.log("✅ Telegram bot to'xtatildi.");
    console.log("👋 Xayr!");
    process.exit(0);
  }).catch((err) => {
    console.error("❌ Bot stop xatolik:", err.message);
    process.exit(1);
  });

  // Agar 5 soniyada to'xtamasa, majburan to'xtatish
  setTimeout(() => {
    console.error("⏰ Graceful shutdown timeout - majburan to'xtatilmoqda");
    process.exit(1);
  }, 5000);
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

export default app;
