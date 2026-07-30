import { Bot, InlineKeyboard, HttpError } from "grammy";
import OpenAI from "openai";
import Database from "better-sqlite3";
import cron from "node-cron";
import dotenv from "dotenv";

dotenv.config();

// ─── Konfiguratsiya ───────────────────────────────────────────────────────────

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const DEFAULT_LANG = process.env.DEFAULT_LANG || "uz";
const DATABASE_PATH = process.env.DATABASE_PATH || "./posts.db";

if (!TELEGRAM_BOT_TOKEN) {
  console.error("❌ TELEGRAM_BOT_TOKEN .env faylida topilmadi!");
  console.error("📄 .env.example faylidan nusxa oling va tokenlarni kiriting:");
  console.error("   cp .env.example .env");
  process.exit(1);
}

if (!GROQ_API_KEY) {
  console.error("❌ GROQ_API_KEY .env faylida topilmadi!");
  console.error("📄 .env.example faylidan nusxa oling va kalitni kiriting:");
  console.error("   cp .env.example .env");
  process.exit(1);
}

// ─── SQLite Database ──────────────────────────────────────────────────────────

let db;
try {
  db = new Database(DATABASE_PATH);
  console.log(`✅ Ma'lumotlar bazasi ochildi: ${DATABASE_PATH}`);
} catch (dbError) {    console.error(`❌ Ma'lumotlar bazasini ochishda xatolik: ${DATABASE_PATH}`);
    console.error(dbError.message);
    console.error("📂 Papka mavjudligini tekshiring (better-sqlite3 papka yaratmaydi).");
    console.error("💡 DATABASE_PATH env o'zgaruvchisini tekshiring yoki .env faylini sozlang.");
    process.exit(1);
}

// Jadval yaratish
db.exec(`
  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    topic TEXT NOT NULL,
    style TEXT NOT NULL,
    hook TEXT NOT NULL,
    content TEXT NOT NULL,
    cta TEXT NOT NULL,
    lang TEXT DEFAULT 'uz',
    created_at TEXT DEFAULT (datetime('now')),
    scheduled_for TEXT,
    is_published INTEGER DEFAULT 0
  )
`);

// Jadval yaratish: foydalanuvchi sozlamalari
db.exec(`
  CREATE TABLE IF NOT EXISTS user_settings (
    user_id INTEGER PRIMARY KEY,
    lang TEXT DEFAULT 'uz',
    created_at TEXT DEFAULT (datetime('now'))
  )
`);

// Prepared statements
const insertPost = db.prepare(`
  INSERT INTO posts (user_id, topic, style, hook, content, cta, lang)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);

const getUserPosts = db.prepare(`
  SELECT * FROM posts WHERE user_id = ? ORDER BY created_at DESC LIMIT 20
`);

const getUserLang = db.prepare(`
  SELECT lang FROM user_settings WHERE user_id = ?
`);

const setUserLang = db.prepare(`
  INSERT OR REPLACE INTO user_settings (user_id, lang) VALUES (?, ?)
`);

// ─── Groq (OpenAI SDK) sozlamalari ───────────────────────────────────────────

const openai = new OpenAI({
  baseURL: "https://api.groq.com/openai/v1",
  apiKey: GROQ_API_KEY,
});

// ─── AI Model konfiguratsiyasi ──────────────────────────────────────────────

const PRIMARY_MODEL = "llama-3.3-70b-versatile";
const FALLBACK_MODEL = "llama-3.1-8b-instant";

// ─── Telegram HTML escape helper ─────────────────────────────────────────────

function escapeHtml(text) {
  if (!text) return text;
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ─── Til tizimi ───────────────────────────────────────────────────────────────

const LANGUAGES = {
  uz: {
    name: "O'zbekcha",
    flag: "🇺🇿",
    welcome: `<b>🤖 Telegram AI Post Generator</b> ga xush kelibsiz!\n\n<b>🚀</b> Men sizga Telegram kanalingiz uchun yuqori sifatli, viral postlar yaratib beraman.\n\n<b>📝 Qanday ishlaydi?</b>\n1️⃣ Menga istalgan mavzuni yozib yuboring\n2️⃣ AI 2 xil uslubda post tayyorlaydi\n3️⃣ Siz postni nashr etishingiz yoki saqlab qo'yishingiz mumkin\n\n<b>🎯 Misol:</b> "Sun'iy intellekt haqida post" yoki "Motivatsion post"\n\n👉 <b>Marhamat, mavzuni yozing!</b>`,
    loading: (topic) => `⏳ <b>Post tayyorlanmoqda...</b>\n\nAI "${escapeHtml(topic)}" mavzusi bo'yicha eng yaxshi postlarni yaratmoqda...`,
    generating: "⏳ Post tayyorlanmoqda...",
    error_generic: `<b>❌ Kutilmagan xatolik yuz berdi!</b>\n\nIltimos, qaytadan urinib ko'ring yoki administrator bilan bog'laning.`,
    error_retry: `<i>💡 Bir necha daqiqadan so'ng qayta urinib ko'ring yoki boshqa mavzu yozing.</i>`,
    posts_ready: (note) => `<b>📌 Postlar tayyor!</b>${note}\nYuqoridagi tugmalar orqali postlarni boshqaring.`,
    fallback_note: "\n\n<i>⚠️ <b>Eslatma:</b> Asosiy AI modeli band edi, zaxira model ishlatildi.</i>",
    professional_label: "<b>📊 Professional uslub</b>",
    storytelling_label: "<b>📖 Hikoyaviy uslub</b>",
    publish_btn: "🚀 Hozir nashr etish",
    schedule_btn: "⏰ Rejalashtirish",
    publish_success: (style) =>
      `<b>✅ Post nashr etildi!</b>\n\n<b>📌</b> Uslub: ${style}\n<b>📊</b> Kanalga post joylandi va obunachilaringizga ko'rinadi.\n\n<b>💡 Maslahat:</b> Obunachilar bilan muloqot qilishni unutmang!`,
    schedule_success: (style) =>
      `<b>⏰ Post rejalashtirildi!</b>\n\n<b>📌</b> Uslub: ${style}\n<b>🕐</b> Post rejalashtirilgan vaqtda avtomatik nashr etiladi.\n\n<i>💡 Ertangi kunga rejalashtirildi. Aniq vaqtni keyin sozlang.</i>`,
    published_status: "✅ Nashr etilgan",
    not_published_status: "⏳ Nashr etilmagan",
    loading_history: "📚 Postlar yuklanmoqda...",
    callback_regenerate: "🔄 Iltimos, yangi mavzu yozib yuboring!",
    callback_new_topic: "✏️ Yangi mavzu yozing!",
    callback_new_topic_demo: "📝 Marhamat, mavzuni yozing!",
    callback_publish: (label) => `✅ "${label}" uslubidagi post nashr etish uchun tayyorlandi!`,
    callback_schedule: (label) => `⏰ "${label}" uslubidagi post rejalashtirildi!`,
    callback_invalid_lang: "❌ Noto'g'ri til tanlandi!",
    callback_delete_all: "🗑️ Barcha postlar o'chirilsinmi?",
    callback_unknown: "❌ Bu tugma endi ishlamaydi yoki noto'g'ri",
    more_posts: (n) => `<i>💡 ${n} ta post ko'rsatilmadi. To'liq ro'yxatni /history orqali ko'ring.</i>`,
    post_hint: (example) => `ℹ️ <b>Post yaratish uchun mavzu yozing.</b>\n\n<i>Misol: ${example}</i>`,
    history_more: (n) => `\n<i>... va yana ${n} ta post</i>`,
    regenerate_prompt: `<b>🔄 Postni qayta yaratish</b>\n\nIltimos, qayta yaratish uchun yangi mavzu yoki qo'shimcha tafsilotlarni yozib yuboring.👇`,
    new_topic_prompt: `<b>✏️ Yangi post yaratish</b>\n\nIltimos, yangi post uchun mavzuni yozib yuboring.👇\n\n<b>🎯 Misol mavzular:</b>\n• "Kunlik rejalashtirish bo'yicha maslahatlar"\n• "Startaplar uchun marketing strategiyalari"\n• "Kitob o'qishning foydalari"`,
    closed: "❌ Panel yopildi",
    lang_selected: "✅ Til muvaffaqiyatli o'zgartirildi!",
    no_history: "📭 Siz hali hech qanday post yaratmagansiz.\n\n👉 Yangi post yaratish uchun mavzu yozib yuboring!",
    history_title: (n) => `<b>📚 Postlar tarixi</b> (oxirgi ${n} ta)`,
    history_item: (i, p) =>
      `<b>${i}. 🎯 Mavzu:</b> ${escapeHtml(p.topic)}\n<b>📌 Uslub:</b> ${p.style}\n<b>🕐 Yaratilgan:</b> ${p.created_at}\n<b>📊 Holat:</b> ${p.is_published ? "✅ Nashr etilgan" : "⏳ Nashr etilmagan"}\n`,
    help_text: `<b>🤖 Telegram AI Post Generator - Yordam</b>\n\n<b>📝 Mavjud buyruqlar:</b>\n\n/start - Botni qayta ishga tushirish\n/post <matn> - Post yaratish (masalan: /post Motivatsiya haqida)\n/history - Postlar tarixini ko'rish\n/language - Tilni o'zgartirish\n/help - Yordam\n\n<b>💡 Qanday ishlatiladi?</b>\n1. Menga istalgan mavzuni yozib yuboring\n2. AI ikki xil uslubda post tayyorlaydi\n3. Postni nashr eting yoki saqlang\n\n<b>🌐 Qo'llab-quvvatlanadigan tillar:</b>\n🇺🇿 O'zbekcha\n🇬🇧 Ingliz tili\n🇷🇺 Rus tili\n`,
    deleted: "✅ Post o'chirildi",
    cancel: "Bekor qilish",
    delete_btn: "🗑️ O'chirish",
    view_btn: "👁 Ko'rish",
    regenerate_btn: "🔄 Qayta yaratish",
    new_topic_btn: "✏️ Yangi mavzu",
    close_btn: "❌ Yopish",
    // Xatolik xabarlari
    error_service_unavailable: "🤖 <b>AI hozircha juda band!</b>\n\nBarcha AI serverlari to'lib ketgan. Iltimos, bir necha daqiqadan so'ng qayta urinib ko'ring.",
    error_rate_limit: "⏳ <b>So'rovlar soni cheklangan!</b>\n\nQisqa vaqt ichida juda ko'p so'rov yubordingiz. Iltimos, bir necha daqiqa kutib qayta urinib ko'ring.",
    error_api_key: "🔑 <b>API kalit bilan bog'liq muammo!</b>\n\nAI xizmatiga ulanishda ruxsat xatosi. Iltimos, administrator bilan bog'laning.",
    error_model_not_found: "⚙️ <b>AI modeli topilmadi!</b>\n\nSo'ralgan AI modeli hozircha mavjud emas. Iltimos, administrator bilan bog'laning.",
    error_network: "🌐 <b>Internet aloqasida muammo!</b>\n\nAI serveriga ulanishda xatolik. Internetingizni tekshirib, qayta urinib ko'ring.",
    error_parse: "💬 <b>AI javobini tahlil qilishda xatolik!</b>\n\nAI kutilmagan formatda javob qaytardi. Iltimos, qayta urinib ko'ring.",
    error_empty_response: "🔇 <b>AI bo'sh javob qaytardi!</b>\n\nIltimos, mavzuni biroz batafsilroq yozib qayta urinib ko'ring.",
    error_unknown: "❌ <b>Kutilmagan xatolik yuz berdi!</b>\n\nIltimos, qaytadan urinib ko'ring yoki administrator bilan bog'laning.",
  },
  en: {
    name: "English",
    flag: "🇬🇧",
    welcome: `<b>🤖 Telegram AI Post Generator</b> - Welcome!\n\n<b>🚀</b> I'll create high-quality, viral posts for your Telegram channel.\n\n<b>📝 How it works?</b>\n1️⃣ Send me any topic\n2️⃣ AI creates posts in 2 styles\n3️⃣ Publish or save the posts\n\n<b>🎯 Example:</b> "Post about AI" or "Motivational post"\n\n👉 <b>Send me a topic!</b>`,
    loading: (topic) => `⏳ <b>Generating posts...</b>\n\nAI is creating the best posts about "${escapeHtml(topic)}"...`,
    generating: "⏳ Generating posts...",
    error_generic: `<b>❌ An unexpected error occurred!</b>\n\nPlease try again or contact the administrator.`,
    error_retry: `<i>💡 Please try again in a few minutes or send a different topic.</i>`,
    posts_ready: (note) => `<b>📌 Posts ready!</b>${note}\nUse the buttons below to manage posts.`,
    fallback_note: "\n\n<i>⚠️ <b>Note:</b> Main AI model was busy, fallback model used.</i>",
    professional_label: "<b>📊 Professional style</b>",
    storytelling_label: "<b>📖 Storytelling style</b>",
    publish_btn: "🚀 Publish now",
    schedule_btn: "⏰ Schedule",
    publish_success: (style) =>
      `<b>✅ Post published!</b>\n\n<b>📌</b> Style: ${style}\n<b>📊</b> The post has been published to your channel.\n\n<b>💡 Tip:</b> Don't forget to engage with subscribers!`,
    schedule_success: (style) =>
      `<b>⏰ Post scheduled!</b>\n\n<b>📌</b> Style: ${style}\n<b>🕐</b> Will be published automatically at scheduled time.\n\n<i>💡 Scheduled for tomorrow. You can set the exact time later.</i>`,
    published_status: "✅ Published",
    not_published_status: "⏳ Not published",
    loading_history: "📚 Loading posts...",
    callback_regenerate: "🔄 Please send a new topic!",
    callback_new_topic: "✏️ Send a new topic!",
    callback_new_topic_demo: "📝 Please write a topic!",
    callback_publish: (label) => `✅ Post "${label}" style is ready to publish!`,
    callback_schedule: (label) => `⏰ Post "${label}" style has been scheduled!`,
    callback_invalid_lang: "❌ Invalid language selected!",
    callback_delete_all: "🗑️ Delete all posts?",
    callback_unknown: "❌ This button is no longer valid",
    more_posts: (n) => `<i>💡 ${n} posts not shown. Use /history to see full list.</i>`,
    post_hint: (example) => `ℹ️ <b>Send a topic to create a post.</b>\n\n<i>Example: ${example}</i>`,
    history_more: (n) => `\n<i>... and ${n} more posts</i>`,
    regenerate_prompt: `<b>🔄 Regenerate post</b>\n\nPlease send a new topic or additional details to regenerate.👇`,
    new_topic_prompt: `<b>✏️ Create new post</b>\n\nPlease send a topic for the new post.👇\n\n<b>🎯 Examples:</b>\n• "Daily planning tips"\n• "Marketing strategies for startups"\n• "Benefits of reading books"`,
    closed: "❌ Panel closed",
    lang_selected: "✅ Language changed successfully!",
    no_history: "📭 You haven't created any posts yet.\n\n👉 Send a topic to create your first post!",
    history_title: (n) => `<b>📚 Post history</b> (last ${n})`,
    history_item: (i, p) =>
      `<b>${i}. 🎯 Topic:</b> ${escapeHtml(p.topic)}\n<b>📌 Style:</b> ${p.style}\n<b>🕐 Created:</b> ${p.created_at}\n<b>📊 Status:</b> ${p.is_published ? "✅ Published" : "⏳ Not published"}\n`,
    help_text: `<b>🤖 Telegram AI Post Generator - Help</b>\n\n<b>📝 Available commands:</b>\n\n/start - Restart the bot\n/post <text> - Create a post (e.g.: /post About motivation)\n/history - View post history\n/language - Change language\n/help - Help\n\n<b>💡 How to use?</b>\n1. Send me any topic\n2. AI creates two styles of posts\n3. Publish or save them\n\n<b>🌐 Supported languages:</b>\n🇺🇿 Uzbek\n🇬🇧 English\n🇷🇺 Russian\n`,
    deleted: "✅ Post deleted",
    cancel: "Cancel",
    delete_btn: "🗑️ Delete",
    view_btn: "👁 View",
    regenerate_btn: "🔄 Regenerate",
    new_topic_btn: "✏️ New topic",
    close_btn: "❌ Close",
    // Error messages
    error_service_unavailable: "🤖 <b>AI is currently very busy!</b>\n\nAll AI servers are overloaded. Please try again in a few minutes.",
    error_rate_limit: "⏳ <b>Rate limit exceeded!</b>\n\nYou've sent too many requests in a short time. Please wait a few minutes and try again.",
    error_api_key: "🔑 <b>API key issue!</b>\n\nAuthorization error when connecting to AI service. Please contact the administrator.",
    error_model_not_found: "⚙️ <b>AI model not found!</b>\n\nThe requested AI model is currently unavailable. Please contact the administrator.",
    error_network: "🌐 <b>Network connection issue!</b>\n\nError connecting to AI server. Please check your internet and try again.",
    error_parse: "💬 <b>Error parsing AI response!</b>\n\nAI returned an unexpected format. Please try again.",
    error_empty_response: "🔇 <b>AI returned an empty response!</b>\n\nPlease write your topic in more detail and try again.",
    error_unknown: "❌ <b>An unexpected error occurred!</b>\n\nPlease try again or contact the administrator.",
  },
  ru: {
    name: "Русский",
    flag: "🇷🇺",
    welcome: `<b>🤖 Telegram AI Post Generator</b> - Добро пожаловать!\n\n<b>🚀</b> Я создаю высококачественные вирусные посты для вашего Telegram канала.\n\n<b>📝 Как это работает?</b>\n1️⃣ Отправьте мне любую тему\n2️⃣ AI создаст посты в 2 стилях\n3️⃣ Опубликуйте или сохраните посты\n\n<b>🎯 Пример:</b> "Пост об ИИ" или "Мотивационный пост"\n\n👉 <b>Отправьте тему!</b>`,
    loading: (topic) => `⏳ <b>Генерация постов...</b>\n\nAI создаёт лучшие посты на тему "${escapeHtml(topic)}"...`,
    generating: "⏳ Генерация постов...",
    error_generic: `<b>❌ Произошла неожиданная ошибка!</b>\n\nПожалуйста, попробуйте снова или свяжитесь с администратором.`,
    error_retry: `<i>💡 Пожалуйста, попробуйте через несколько минут или отправьте другую тему.</i>`,
    posts_ready: (note) => `<b>📌 Посты готовы!</b>${note}\nИспользуйте кнопки ниже для управления.`,
    fallback_note: "\n\n<i>⚠️ <b>Примечание:</b> Основная модель AI была занята, использована резервная модель.</i>",
    professional_label: "<b>📊 Профессиональный стиль</b>",
    storytelling_label: "<b>📖 Сторителлинг</b>",
    publish_btn: "🚀 Опубликовать",
    schedule_btn: "⏰ Запланировать",
    publish_success: (style) =>
      `<b>✅ Пост опубликован!</b>\n\n<b>📌</b> Стиль: ${style}\n<b>📊</b> Пост опубликован на канале.\n\n<b>💡 Совет:</b> Не забывайте общаться с подписчиками!`,
    schedule_success: (style) =>
      `<b>⏰ Пост запланирован!</b>\n\n<b>📌</b> Стиль: ${style}\n<b>🕐</b> Будет опубликован автоматически в запланированное время.\n\n<i>💡 Запланировано на завтра. Точное время можно настроить позже.</i>`,
    published_status: "✅ Опубликован",
    not_published_status: "⏳ Не опубликован",
    loading_history: "📚 Загрузка постов...",
    callback_regenerate: "🔄 Пожалуйста, отправьте новую тему!",
    callback_new_topic: "✏️ Отправьте новую тему!",
    callback_new_topic_demo: "📝 Пожалуйста, напишите тему!",
    callback_publish: (label) => `✅ Пост в стиле "${label}" готов к публикации!`,
    callback_schedule: (label) => `⏰ Пост в стиле "${label}" запланирован!`,
    callback_invalid_lang: "❌ Неверный выбор языка!",
    callback_delete_all: "🗑️ Удалить все посты?",
    callback_unknown: "❌ Эта кнопка больше недействительна",
    more_posts: (n) => `<i>💡 ${n} постов не показаны. Используйте /history для полного списка.</i>`,
    post_hint: (example) => `ℹ️ <b>Отправьте тему для создания поста.</b>\n\n<i>Пример: ${example}</i>`,
    history_more: (n) => `\n<i>... и ещё ${n} постов</i>`,
    regenerate_prompt: `<b>🔄 Пересоздать пост</b>\n\nПожалуйста, отправьте новую тему или дополнительные детали.👇`,
    new_topic_prompt: `<b>✏️ Создать новый пост</b>\n\nПожалуйста, отправьте тему для нового поста.👇\n\n<b>🎯 Примеры:</b>\n• "Советы по ежедневному планированию"\n• "Маркетинговые стратегии для стартапов"\n• "Польза чтения книг"`,
    closed: "❌ Панель закрыта",
    lang_selected: "✅ Язык успешно изменён!",
    no_history: "📭 Вы ещё не создали ни одного поста.\n\n👉 Отправьте тему, чтобы создать первый пост!",
    history_title: (n) => `<b>📚 История постов</b> (последние ${n})`,
    history_item: (i, p) =>
      `<b>${i}. 🎯 Тема:</b> ${escapeHtml(p.topic)}\n<b>📌 Стиль:</b> ${p.style}\n<b>🕐 Создан:</b> ${p.created_at}\n<b>📊 Статус:</b> ${p.is_published ? "✅ Опубликован" : "⏳ Не опубликован"}\n`,
    help_text: `<b>🤖 Telegram AI Post Generator - Помощь</b>\n\n<b>📝 Доступные команды:</b>\n\n/start - Перезапуск бота\n/post <текст> - Создать пост (например: /post О мотивации)\n/history - История постов\n/language - Сменить язык\n/help - Помощь\n\n<b>💡 Как использовать?</b>\n1. Отправьте мне любую тему\n2. AI создаст посты в двух стилях\n3. Опубликуйте или сохраните их\n\n<b>🌐 Поддерживаемые языки:</b>\n🇺🇿 Узбекский\n🇬🇧 Английский\n🇷🇺 Русский\n`,
    deleted: "✅ Пост удалён",
    cancel: "Отмена",
    delete_btn: "🗑️ Удалить",
    view_btn: "👁 Просмотр",
    regenerate_btn: "🔄 Пересоздать",
    new_topic_btn: "✏️ Новая тема",
    close_btn: "❌ Закрыть",
    // Сообщения об ошибках
    error_service_unavailable: "🤖 <b>AI сейчас очень занят!</b>\n\nВсе AI серверы перегружены. Пожалуйста, попробуйте через несколько минут.",
    error_rate_limit: "⏳ <b>Превышен лимит запросов!</b>\n\nВы отправили слишком много запросов. Пожалуйста, подождите несколько минут и попробуйте снова.",
    error_api_key: "🔑 <b>Проблема с API ключом!</b>\n\nОшибка авторизации при подключении к AI сервису. Пожалуйста, свяжитесь с администратором.",
    error_model_not_found: "⚙️ <b>AI модель не найдена!</b>\n\nЗапрошенная AI модель в данный момент недоступна. Пожалуйста, свяжитесь с администратором.",
    error_network: "🌐 <b>Проблема с интернет-соединением!</b>\n\nОшибка подключения к AI серверу. Проверьте интернет и попробуйте снова.",
    error_parse: "💬 <b>Ошибка анализа ответа AI!</b>\n\nAI вернул ответ в неожиданном формате. Пожалуйста, попробуйте снова.",
    error_empty_response: "🔇 <b>AI вернул пустой ответ!</b>\n\nПожалуйста, напишите тему более подробно и попробуйте снова.",
    error_unknown: "❌ <b>Произошла неожиданная ошибка!</b>\n\nПожалуйста, попробуйте снова или свяжитесь с администратором.",
  },
};

// ─── Til yordamchi funksiyasi ────────────────────────────────────────────────

function getLang(userId) {
  try {
    const row = getUserLang.get(userId);
    return row?.lang || DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}

function t(userId, key, ...args) {
  const lang = getLang(userId);
  const strings = LANGUAGES[lang] || LANGUAGES[DEFAULT_LANG];
  const value = strings[key];
  if (typeof value === "function") {
    return value(...args);
  }
  return value || key;
}

// ─── AI yordamchi funksiyalari ─────────────────────────────────────────────

async function callAIWithFallback(
  primaryModel,
  fallbackModel,
  systemPrompt,
  userMessage
) {
  let usedFallback = false;
  let lastError = null;

  // ── Asosiy model ──────────────────────────────────────────────────────────
  try {
    console.log(`📡 AI so'rov: ${primaryModel}`);

    const response = await openai.chat.completions.create({
      model: primaryModel,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      temperature: 0.8,
      max_tokens: 2000,
      response_format: { type: "json_object" },
    });

    const text = response.choices?.[0]?.message?.content;

    if (text) {
      console.log(`✅ ${primaryModel} dan javob olindi`);
      return { text, usedFallback };
    }

    throw new Error("AI dan bo'sh javob keldi");
  } catch (error) {
    lastError = error;
    console.log(
      `🔄 ${primaryModel} muvaffaqiyatsiz: ${error.message}. ${fallbackModel} ga o'tish...`
    );
  }

  // ── Zaxira model ──────────────────────────────────────────────────────────
  usedFallback = true;
  try {
    console.log(`📡 Zaxira model: ${fallbackModel}`);

    const response = await openai.chat.completions.create({
      model: fallbackModel,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      temperature: 0.8,
      max_tokens: 2000,
      response_format: { type: "json_object" },
    });

    const text = response.choices?.[0]?.message?.content;

    if (text) {
      console.log(`✅ ${fallbackModel} dan javob olindi (zaxira model)`);
      return { text, usedFallback };
    }

    throw new Error(`Zaxira model ${fallbackModel} bo'sh javob qaytardi`);
  } catch (fallbackError) {
    console.error(`❌ ${fallbackModel} ham muvaffaqiyatsiz:`, fallbackError.message);
    // Asl xatolikni ham saqlaymiz
    throw new Error(
      `Ikkala AI modeli ham ishlamayapti. Asosiy: ${lastError?.message}. Zaxira: ${fallbackError.message}`
    );
  }
}

/**
 * Xatolik turiga qarab foydalanuvchiga chiroyli xabar qaytaradi
 */
function getErrorMessage(userId, error) {
  const msg = (error.message || "").toLowerCase();
  const status = error.status || error.code || 0;

  if (
    status === 503 ||
    msg.includes("503") ||
    msg.includes("service unavailable") ||
    msg.includes("high demand")
  ) {
    return t(userId, "error_service_unavailable");
  }
  if (
    status === 429 ||
    msg.includes("429") ||
    msg.includes("too many requests") ||
    msg.includes("rate limit")
  ) {
    return t(userId, "error_rate_limit");
  }
  if (
    status === 401 ||
    status === 403 ||
    msg.includes("api key") ||
    msg.includes("unauthorized") ||
    msg.includes("forbidden")
  ) {
    return t(userId, "error_api_key");
  }
  if (
    status === 404 ||
    msg.includes("not found") ||
    msg.includes("model")
  ) {
    return t(userId, "error_model_not_found");
  }
  if (
    msg.includes("timeout") ||
    msg.includes("etimedout") ||
    msg.includes("fetch") ||
    msg.includes("network") ||
    msg.includes("econnrefused")
  ) {
    return t(userId, "error_network");
  }
  if (
    msg.includes("parse") ||
    msg.includes("json") ||
    msg.includes("tahlil")
  ) {
    return t(userId, "error_parse");
  }
  if (msg.includes("bo'sh javob") || msg.includes("empty")) {
    return t(userId, "error_empty_response");
  }

  // Noma'lum xatolik
  return t(userId, "error_unknown");
}

/**
 * Tilga mos system prompt yaratadi
 */
function getSystemPrompt(lang) {
  if (lang === "en") {
    return `You are an AI that creates high-quality, viral posts for Telegram channels.

Your task: Create 2 posts in different styles based on the user's topic.

POST STRUCTURE (required for each post):
1. HOOK - 1-2 lines, attention-grabbing, interesting, surprising, or a question
2. CONTENT - 3-5 lines, valuable information, life hacks, statistics, or insights
3. CTA - 1 line, call to action encouraging engagement (like, comment, share)

2 STYLES:
1. "professional" — Formal, authoritative, fact and statistic-based. Enriched with numbers, dates, percentages. In English.
2. "storytelling" — Narrative, emotional, conversational. Through personal experience, life situation, or metaphor. In English.

IMPORTANT: Return ONLY the following JSON format, without any additional text, comments, or marks:

{
  "posts": [
    {
      "style": "professional",
      "hook": "Hook text (1-2 lines)",
      "content": "Content text (3-5 lines)",
      "cta": "CTA text (1 line)"
    },
    {
      "style": "storytelling",
      "hook": "Hook text (1-2 lines)",
      "content": "Content text (3-5 lines)",
      "cta": "CTA text (1 line)"
    }
  ]
}

Posts should be engaging, with emojis where appropriate, and in Telegram-compatible format.`;
  }

  if (lang === "ru") {
    return `Вы — AI, создающий высококачественные вирусные посты для Telegram каналов.

Ваша задача: Создать 2 поста в разных стилях на тему, указанную пользователем.

СТРУКТУРА ПОСТА (обязательно для каждого поста):
1. HOOK (Заголовок) - 1-2 строки, привлекающий внимание, интересный, удивительный или вопрос
2. CONTENT (Содержание) - 3-5 строк, ценная информация, лайфхаки, статистика или мысли
3. CTA (Призыв к действию) - 1 строка, побуждение читателя к взаимодействию (лайк, комментарий, репост)

2 СТИЛЯ:
1. "professional" — Официальный, убедительный, основанный на фактах и статистике. Обогащён цифрами, датами, процентами. На русском языке.
2. "storytelling" — Повествовательный, эмоциональный, простым разговорным языком. Через личный опыт, жизненную ситуацию или метафору. На русском языке.

ВАЖНО: Верните ТОЛЬКО следующий JSON формат, без дополнительного текста, комментариев или символов:

{
  "posts": [
    {
      "style": "professional",
      "hook": "Текст хука (1-2 строки)",
      "content": "Текст контента (3-5 строк)",
      "cta": "Текст CTA (1 строка)"
    },
    {
      "style": "storytelling",
      "hook": "Текст хука (1-2 строки)",
      "content": "Текст контента (3-5 строк)",
      "cta": "Текст CTA (1 строка)"
    }
  ]
}

Посты должны быть яркими, с эмодзи, в формате, совместимом с Telegram.`;
  }

  // Uzbek (default)
  return `Siz Telegram kanallari uchun yuqori sifatli, viral postlar yaratuvchi AIsiz.

Sizning vazifangiz: foydalanuvchi bergan mavzu bo'yicha 2 xil uslubda post tayyorlab berish.

POST STRUKTURASI (har bir post uchun majburiy):
1. HOOK (Boshlanish) - 1-2 qator, o'quvchini tortib oluvchi, qiziqarli, hayratlanarli yoki savol tarzida
2. CONTENT (Asosiy mazmun) - 3-5 qator, qimmatli ma'lumot, hayotiy hacks, statistika yoki fikr
3. CTA (Harakatga chaqiruv) - 1 qator, o'quvchini post bilan muloqotga undovchi (like, comment, repost)

2 TA USLUB:
1. "professional" — Rasmiy, ishonchli, fakt va statistikaga asoslangan. Raqamlar, sana, foizlar bilan boyitilgan. O'zbek tilida.
2. "storytelling" — Hikoyaviy, hissiy, oddiy so'zlashuv tilida. Shaxsiy tajriba, hayotiy vaziyat yoki metafora orqali. O'zbek tilida.

MUHIM: Javobni FAQAT quyidagi JSON formatda qaytaring, hech qanday qo'shimcha matn, izoh yoki belgisiz:

{
  "posts": [
    {
      "style": "professional",
      "hook": "Hook matni (1-2 qator)",
      "content": "Content matni (3-5 qator)",
      "cta": "CTA matni (1 qator)"
    },
    {
      "style": "storytelling",
      "hook": "Hook matni (1-2 qator)",
      "content": "Content matni (3-5 qator)",
      "cta": "CTA matni (1 qator)"
    }
  ]
}

Postlar o'zbek tilida, yorqin, emoji bilan boyitilgan va Telegram formatiga mos bo'lsin.`;
}

// ─── Bot sozlamalari ─────────────────────────────────────────────────────────

const bot = new Bot(TELEGRAM_BOT_TOKEN);

// ─── Telegram API retry/backoff transformeri ──────────────────────────────

bot.api.config.use(async (prev, method, payload, signal) => {
  const MAX_RETRIES = 3;
  let lastError;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await prev(method, payload, signal);
    } catch (error) {
      lastError = error;

      const errMsg = error.message || "";
      const innerMsg = error?.error?.message || "";
      const combinedMsg = errMsg + " " + innerMsg;

      const isRetryable =
        error instanceof HttpError ||
        combinedMsg.includes("ECONNRESET") ||
        combinedMsg.includes("ETIMEDOUT") ||
        combinedMsg.includes("ECONNREFUSED") ||
        combinedMsg.includes("ENOTFOUND") ||
        combinedMsg.includes("socket") ||
        combinedMsg.includes("timeout") ||
        combinedMsg.includes("fetch") ||
        error?.error?.type === "system" ||
        error?.error?.code === "ECONNRESET" ||
        error?.error?.code === "ETIMEDOUT";

      const isRetryLimit = attempt === MAX_RETRIES;

      if (!isRetryable || isRetryLimit) {
        if (isRetryLimit) {
          console.log(
            `⛔ ${method} uchun ${MAX_RETRIES} ta urinish tugadi: ${error.message}`
          );
        }
        throw error;
      }

      const delay = 1000 * Math.pow(2, attempt); // 1s → 2s → 4s
      console.log(
        `🔄 ${method} uchun qayta urinish ${attempt + 1}/${MAX_RETRIES} (${delay}ms)...`
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
});

// ─── Botga xizmat ko'rsatish funksiyasi ──────────────────────────────────────

async function generateAndSendPosts(ctx, userId, userTopic) {
  const lang = getLang(userId);
  const systemPrompt = getSystemPrompt(lang);

  // Yuklanayotgan xabar
  const loadingMsg = await ctx.reply(t(userId, "loading", userTopic), {
    parse_mode: "HTML",
  });

  try {
    // Foydalanuvchi tiliga mos so'rov yuborish
    let userMessage;
    if (lang === "ru") {
      userMessage = `Создай 2 поста в разных стилях на тему: "${userTopic}"`;
    } else if (lang === "en") {
      userMessage = `Create 2 posts in different styles on the topic: "${userTopic}"`;
    } else {
      userMessage = `Quyidagi mavzu bo'yicha 2 xil uslubda post tayyorlab ber: "${userTopic}"`;
    }

    const { text: responseText, usedFallback } = await callAIWithFallback(
      PRIMARY_MODEL,
      FALLBACK_MODEL,
      systemPrompt,
      userMessage
    );

    if (!responseText) {
      throw new Error("AI dan bo'sh javob keldi");
    }

    // JSON ni parse qilish
    let data;
    try {
      data = JSON.parse(responseText);
    } catch (parseError) {
      console.error("JSON parse xatosi:", parseError.message);
      console.error("Raw response:", responseText);
      throw new Error("AI javobini tahlil qilishda xatolik");
    }

    const posts = data.posts;

    if (!posts || !Array.isArray(posts) || posts.length < 2) {
      throw new Error("AI dan noto'g'ri formatda javob keldi");
    }

    // Yuklanayotgan xabarni o'chirish
    try {
      await ctx.api.deleteMessage(ctx.chat.id, loadingMsg.message_id);
    } catch (deleteErr) {
      console.log("⚠️ Yuklanish xabarini o'chirib bo'lmadi:", deleteErr.message);
    }

    // Har bir postni alohida chiqarish va bazaga saqlash
    for (const post of posts) {
      const styleLabel =
        post.style === "professional"
          ? t(userId, "professional_label")
          : t(userId, "storytelling_label");

      const formattedPost =
        `${styleLabel}\n\n` +
        `<b>🔥 HOOK:</b>\n${escapeHtml(post.hook)}\n\n` +
        `<b>📝 CONTENT:</b>\n${escapeHtml(post.content)}\n\n` +
        `<b>👇 CTA:</b>\n${escapeHtml(post.cta)}\n\n` +
        `─ • ───── • ─ • ───── • ─`;

      // Postni bazaga saqlash va ID sini olish — to'g'ri postni yangilash uchun
      const insertInfo = insertPost.run(
        userId,
        userTopic,
        post.style,
        post.hook,
        post.content,
        post.cta,
        lang
      );
      const postId = Number(insertInfo.lastInsertRowid);

      // Tugmalarga post ID sini qo'shamiz — to'g'ri postni yangilash uchun
      const actionKeyboard = InlineKeyboard.from([
        [
          { text: t(userId, "publish_btn"), callback_data: `publish:${postId}:${post.style}` },
          { text: t(userId, "schedule_btn"), callback_data: `schedule:${postId}:${post.style}` },
        ],
      ]);

      await ctx.reply(formattedPost, {
        parse_mode: "HTML",
        reply_markup: actionKeyboard,
      });
    }

    // Xabar boshqaruv paneli
    const fallbackNote = usedFallback ? t(userId, "fallback_note") : "";
    const controlKeyboard = new InlineKeyboard()
      .text(t(userId, "regenerate_btn"), "regenerate")
      .text(t(userId, "new_topic_btn"), "new_topic")
      .text(t(userId, "close_btn"), "close");

    await ctx.reply(t(userId, "posts_ready", fallbackNote), {
      parse_mode: "HTML",
      reply_markup: controlKeyboard,
    });
  } catch (error) {
    console.error("❌ Xatolik:", error.message);

    // Yuklanayotgan xabarni o'chirish
    try {
      await ctx.api.deleteMessage(ctx.chat.id, loadingMsg.message_id);
    } catch (deleteErr) {
      console.log("⚠️ Xatolik xabarini o'chirib bo'lmadi:", deleteErr.message);
    }

    const userFriendlyError = getErrorMessage(userId, error);
    await ctx.reply(
      `${userFriendlyError}\n\n${t(userId, "error_retry")}`,
      { parse_mode: "HTML" }
    );
  }
}

// ─── /start komandasi ─────────────────────────────────────────────────────────

bot.command("start", async (ctx) => {
  const userId = ctx.from?.id || 0;

  const keyboard = new InlineKeyboard()
    .text(t(userId, "new_topic_btn"), "new_topic")
    .text(t(userId, "regenerate_btn"), "regenerate_demo");

  await ctx.reply(t(userId, "welcome"), {
    parse_mode: "HTML",
    reply_markup: keyboard,
  });
});

// ─── /post komandasi ─────────────────────────────────────────────────────────

bot.command("post", async (ctx) => {
  const userId = ctx.from?.id || 0;
  const topic = ctx.message?.text?.replace(/^\/post(@\w+)?\s*/i, "").trim();

  if (!topic) {
    const keyboard = new InlineKeyboard().text(
      t(userId, "new_topic_btn"),
      "new_topic"
    );
    await ctx.reply(t(userId, "post_hint", "/post Motivatsiya haqida"), {
      parse_mode: "HTML",
      reply_markup: keyboard,
    });
    return;
  }

  await generateAndSendPosts(ctx, userId, topic);
});

// ─── /history komandasi ───────────────────────────────────────────────────────

bot.command("history", async (ctx) => {
  const userId = ctx.from?.id || 0;

  try {
    const posts = getUserPosts.all(userId);

    if (!posts || posts.length === 0) {
      const keyboard = new InlineKeyboard().text(
        t(userId, "new_topic_btn"),
        "new_topic"
      );
      await ctx.reply(t(userId, "no_history"), {
        parse_mode: "HTML",
        reply_markup: keyboard,
      });
      return;
    }

    const count = posts.length;
    let historyText = t(userId, "history_title", count) + "\n\n";

    for (let i = 0; i < Math.min(posts.length, 5); i++) {
      const p = posts[i];
      historyText += t(userId, "history_item", i + 1, p);
    }

    if (posts.length > 5) {
      historyText += t(userId, "history_more", posts.length - 5);
    }

    const keyboard = new InlineKeyboard()
      .text(t(userId, "view_btn"), "history_view")
      .text(t(userId, "delete_btn"), "history_delete");

    await ctx.reply(historyText, {
      parse_mode: "HTML",
      reply_markup: keyboard,
    });
  } catch (error) {
    console.error("History xatolik:", error.message);
    await ctx.reply(t(userId, "error_generic"), { parse_mode: "HTML" });
  }
});

// ─── /language komandasi ──────────────────────────────────────────────────────

bot.command("language", async (ctx) => {
  const userId = ctx.from?.id || 0;
  const currentLang = getLang(userId);

  const keyboard = new InlineKeyboard()
    .text(`🇺🇿 O'zbekcha ${currentLang === "uz" ? "✅" : ""}`, "lang:uz")
    .text(`🇬🇧 English ${currentLang === "en" ? "✅" : ""}`, "lang:en")
    .row()
    .text(`🇷🇺 Русский ${currentLang === "ru" ? "✅" : ""}`, "lang:ru");

  const currentLangName = LANGUAGES[currentLang]?.name || "O'zbekcha";
  const currentFlag = LANGUAGES[currentLang]?.flag || "🇺🇿";

  // Tilni tanlash matnini foydalanuvchi tilida ko'rsatish
  const langHeader = currentLang === "uz"
    ? `<b>🌐 Tilni tanlang</b>`
    : currentLang === "ru"
    ? `<b>🌐 Выберите язык</b>`
    : `<b>🌐 Choose language</b>`;

  const langCurrent = currentLang === "uz"
    ? `Joriy til: ${currentFlag} ${currentLangName}`
    : currentLang === "ru"
    ? `Текущий язык: ${currentFlag} ${currentLangName}`
    : `Current language: ${currentFlag} ${currentLangName}`;

  const langPrompt = currentLang === "uz"
    ? `👇 Kerakli tilni tanlang:`
    : currentLang === "ru"
    ? `👇 Выберите нужный язык:`
    : `👇 Select the desired language:`;

  await ctx.reply(
    `${langHeader}\n\n${langCurrent}\n\n${langPrompt}`,
    {
      parse_mode: "HTML",
      reply_markup: keyboard,
    }
  );
});

// ─── /help komandasi ──────────────────────────────────────────────────────────

bot.command("help", async (ctx) => {
  const userId = ctx.from?.id || 0;
  await ctx.reply(t(userId, "help_text"), { parse_mode: "HTML" });
});

// ─── Matnli xabarlarni qayta ishlash ─────────────────────────────────────────

bot.on("message:text", async (ctx) => {
  const userId = ctx.from?.id || 0;
  const userTopic = ctx.message.text;

  await generateAndSendPosts(ctx, userId, userTopic);
});

// ─── Inline tugmalar uchun callback handler ──────────────────────────────────

bot.callbackQuery(/^publish:(\d+):(.+)$/, async (ctx) => {
  const userId = ctx.from?.id || 0;

  try {
    const postId = parseInt(ctx.match[1]);
    const style = ctx.match[2];
    const styleLabel =
      style === "professional"
        ? t(userId, "professional_label")
        : t(userId, "storytelling_label");

    // Bazada published holatini yangilash
    try {
      db.prepare("UPDATE posts SET is_published = 1 WHERE id = ?").run(postId);
    } catch (dbError) {
      console.error("Publish DB xatolik:", dbError.message);
    }

    await ctx.answerCallbackQuery({
      text: t(userId, "callback_publish", styleLabel),
      show_alert: false,
    });

    try {
      await ctx.editMessageReplyMarkup({ reply_markup: null });
    } catch (editErr) {
      console.log("⚠️ Tugmalarni o'chirib bo'lmadi:", editErr.message);
    }

    await ctx.reply(t(userId, "publish_success", styleLabel), {
      parse_mode: "HTML",
    });
  } catch (error) {
    console.error("Publish callback xatolik:", error.message);
  }
});

bot.callbackQuery(/^schedule:(\d+):(.+)$/, async (ctx) => {
  const userId = ctx.from?.id || 0;

  try {
    const postId = parseInt(ctx.match[1]);
    const style = ctx.match[2];
    const styleLabel =
      style === "professional"
        ? t(userId, "professional_label")
        : t(userId, "storytelling_label");

    // Postni bazada scheduled_for ni yangilash (ertangi kunga)
    try {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(10, 0, 0, 0);
      const scheduledTime = tomorrow.toISOString();

      db.prepare("UPDATE posts SET scheduled_for = ? WHERE id = ?").run(scheduledTime, postId);
    } catch (dbError) {
      console.error("Schedule DB xatolik:", dbError.message);
    }

    await ctx.answerCallbackQuery({
      text: t(userId, "callback_schedule", styleLabel),
      show_alert: true,
    });

    try {
      await ctx.editMessageReplyMarkup({ reply_markup: null });
    } catch (editErr) {
      console.log("⚠️ Tugmalarni o'chirib bo'lmadi:", editErr.message);
    }

    await ctx.reply(t(userId, "schedule_success", styleLabel), {
      parse_mode: "HTML",
    });
  } catch (error) {
    console.error("Schedule callback xatolik:", error.message);
  }
});

bot.callbackQuery("regenerate", async (ctx) => {
  const userId = ctx.from?.id || 0;

  try {
    await ctx.answerCallbackQuery({
      text: t(userId, "callback_regenerate"),
      show_alert: false,
    });

    try {
      await ctx.editMessageReplyMarkup({ reply_markup: null });
    } catch (editErr) {
      console.log("⚠️ Tugmalarni o'chirib bo'lmadi:", editErr.message);
    }

    await ctx.reply(t(userId, "regenerate_prompt"), { parse_mode: "HTML" });
  } catch (error) {
    console.error("Regenerate callback xatolik:", error.message);
  }
});

bot.callbackQuery("regenerate_demo", async (ctx) => {
  const userId = ctx.from?.id || 0;

  try {
    await ctx.answerCallbackQuery({
      text: t(userId, "callback_new_topic_demo"),
      show_alert: false,
    });

    try {
      await ctx.editMessageReplyMarkup({ reply_markup: null });
    } catch (editErr) {
      console.log("⚠️ Tugmalarni o'chirib bo'lmadi:", editErr.message);
    }

    await ctx.reply(t(userId, "new_topic_prompt"), { parse_mode: "HTML" });
  } catch (error) {
    console.error("Regenerate demo callback xatolik:", error.message);
  }
});

bot.callbackQuery("new_topic", async (ctx) => {
  const userId = ctx.from?.id || 0;

  try {
    await ctx.answerCallbackQuery({
      text: t(userId, "callback_new_topic"),
      show_alert: false,
    });

    try {
      await ctx.editMessageReplyMarkup({ reply_markup: null });
    } catch (editErr) {
      console.log("⚠️ Tugmalarni o'chirib bo'lmadi:", editErr.message);
    }

    await ctx.reply(t(userId, "new_topic_prompt"), { parse_mode: "HTML" });
  } catch (error) {
    console.error("New topic callback xatolik:", error.message);
  }
});

bot.callbackQuery("close", async (ctx) => {
  const userId = ctx.from?.id || 0;

  try {
    await ctx.answerCallbackQuery({
      text: t(userId, "closed"),
      show_alert: false,
    });

    await ctx.deleteMessage();
  } catch (error) {
    console.error("Close callback xatolik:", error.message);
  }
});

// ─── History callback handlers ────────────────────────────────────────────────

bot.callbackQuery("history_view", async (ctx) => {
  const userId = ctx.from?.id || 0;

  try {
    await ctx.answerCallbackQuery({
      text: t(userId, "loading_history"),
      show_alert: false,
    });

    const posts = getUserPosts.all(userId);

    if (!posts || posts.length === 0) {
      await ctx.reply(t(userId, "no_history"), { parse_mode: "HTML" });
      return;
    }

    // Eng so'nggi 3 ta postni ko'rsatish
    const recentPosts = posts.slice(0, 3);
    for (const p of recentPosts) {
      const styleLabel =
        p.style === "professional"
          ? t(userId, "professional_label")
          : t(userId, "storytelling_label");

      const statusText = p.is_published
        ? t(userId, "published_status")
        : t(userId, "not_published_status");

      const postText =
        `${styleLabel}\n\n` +
        `<b>🎯 Mavzu:</b> ${escapeHtml(p.topic)}\n` +
        `<b>🕐 Yaratilgan:</b> ${p.created_at}\n` +
        `<b>📊 Holat:</b> ${statusText}\n\n` +
        `<b>🔥 HOOK:</b>\n${escapeHtml(p.hook)}\n\n` +
        `<b>📝 CONTENT:</b>\n${escapeHtml(p.content)}\n\n` +
        `<b>👇 CTA:</b>\n${escapeHtml(p.cta)}\n\n` +
        `─ • ───── • ─ • ───── • ─`;

      await ctx.reply(postText, { parse_mode: "HTML" });
    }

    if (posts.length > 3) {
      await ctx.reply(t(userId, "more_posts", posts.length - 3), {
        parse_mode: "HTML",
      });
    }
  } catch (error) {
    console.error("History view xatolik:", error.message);
  }
});

bot.callbackQuery("history_delete", async (ctx) => {
  const userId = ctx.from?.id || 0;

  try {
    const keyboard = new InlineKeyboard()
      .text(t(userId, "delete_btn"), "history_confirm_delete")
      .text(t(userId, "cancel"), "history_cancel");

    await ctx.editMessageReplyMarkup({ reply_markup: keyboard });
    await ctx.answerCallbackQuery({
      text: t(userId, "callback_delete_all"),
      show_alert: true,
    });
  } catch (error) {
    console.error("History delete xatolik:", error.message);
  }
});

bot.callbackQuery("history_confirm_delete", async (ctx) => {
  const userId = ctx.from?.id || 0;

  try {
    db.prepare("DELETE FROM posts WHERE user_id = ?").run(userId);

    await ctx.editMessageReplyMarkup({ reply_markup: null });
    await ctx.reply(t(userId, "deleted"), { parse_mode: "HTML" });

    await ctx.answerCallbackQuery({
      text: t(userId, "deleted"),
      show_alert: false,
    });
  } catch (error) {
    console.error("History confirm delete xatolik:", error.message);
  }
});

bot.callbackQuery("history_cancel", async (ctx) => {
  const userId = ctx.from?.id || 0;

  try {
    await ctx.answerCallbackQuery({
      text: t(userId, "cancel"),
      show_alert: false,
    });
  } catch (error) {
    console.error("History cancel xatolik:", error.message);
  }
});

// ─── Language callback handlers ──────────────────────────────────────────────

bot.callbackQuery(/^lang:(.+)$/, async (ctx) => {
  const userId = ctx.from?.id || 0;
  const selectedLang = ctx.match[1];

  try {
    if (!LANGUAGES[selectedLang]) {
      await ctx.answerCallbackQuery({
        text: t(userId, "callback_invalid_lang"),
        show_alert: true,
      });
      return;
    }

    setUserLang.run(userId, selectedLang);

    await ctx.answerCallbackQuery({
      text: LANGUAGES[selectedLang].lang_selected,
      show_alert: false,
    });

    try {
      await ctx.editMessageReplyMarkup({ reply_markup: null });
    } catch (editErr) {
      console.log("⚠️ Tugmalarni o'chirib bo'lmadi:", editErr.message);
    }

    await ctx.reply(
      `${LANGUAGES[selectedLang].flag} <b>${LANGUAGES[selectedLang].name}</b>\n\n${t(userId, "lang_selected")}`,
      { parse_mode: "HTML" }
    );
  } catch (error) {
    console.error("Language callback xatolik:", error.message);
  }
});

// ─── Noma'lum callback query'lar ─────────────────────────────────────────────

bot.callbackQuery(/.*/, async (ctx) => {
  const userId = ctx.from?.id || 0;
  await ctx.answerCallbackQuery({
    text: t(userId, "callback_unknown"),
    show_alert: true,
  });
});

// ─── Cron: Rejalashtirilgan postlarni tekshirish ─────────────────────────────

cron.schedule("0 * * * *", async () => {
  try {
    const now = new Date().toISOString();

    const scheduledPosts = db
      .prepare(
        "SELECT * FROM posts WHERE scheduled_for IS NOT NULL AND scheduled_for <= ? AND is_published = 0"
      )
      .all(now);

    if (scheduledPosts.length > 0) {
      console.log(
        `⏰ ${scheduledPosts.length} ta rejalashtirilgan post topildi.`
      );

      const updatePublished = db.prepare(
        "UPDATE posts SET is_published = 1, scheduled_for = NULL WHERE id = ?"
      );

      for (const post of scheduledPosts) {
        updatePublished.run(post.id);
        console.log(
          `✅ Post ID ${post.id} (${post.style}) nashr etildi (rejalashtirilgan).`
        );
      }
    }
  } catch (error) {
    console.error("⏰ Cron scheduler xatolik:", error.message);
  }
});

// ─── Console da bot holati ────────────────────────────────────────────────────

bot.catch((error) => {
  console.error("⚠️ Bot.catch ushladi:", error.message);
  if (error.error) {
    console.error(
      "Tafsilot:",
      typeof error.error === "object" ? error.error.message : error.error
    );
  }
});

console.log("🤖 Telegram AI Post Generator bot ishga tushdi!");
console.log("🌐 Qo'llab-quvvatlanadigan tillar: O'zbekcha, English, Русский");
console.log("📦 SQLite ma'lumotlar bazasi: posts.db");

// ─── Export ───────────────────────────────────────────────────────────────────

export { PRIMARY_MODEL, FALLBACK_MODEL };

export default bot;
