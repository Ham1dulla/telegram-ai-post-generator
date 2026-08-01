# 🤖 Telegram AI Post Generator

**Sun'iy intellekt yordamida Telegram kanallaringiz uchun yuqori sifatli, viral postlar yaratuvchi bot — Admin Panel bilan.**

Ushbu bot Groq AI (Llama modellari) quvvatidan foydalanib, istalgan mavzu bo'yicha **2 xil uslubda** (Professional va Hikoyaviy) tayyor postlar yaratib beradi. Har bir post o'ziga xos tuzilishga ega: **HOOK** (e'tibor tortuvchi kirish), **CONTENT** (qimmatli mazmun) va **CTA** (harakatga chaqiruv) — ya'ni virallik uchun zarur bo'lgan barcha elementlar.

Bundan tashqari, botda to'liq **🛡️ Admin Panel** mavjud: statistika, foydalanuvchilarni boshqarish, ommaviy xabar (broadcast), ban/unban tizimi.

---

## 📌 Loyiha ma'nosi (Nima uchun bu loyiha?)

Bugungi kunda Telegram kanallarni yuritish eng ommabop biznes va kontent yo'nalishlaridan biri. Biroq har kuni qiziqarli, sifatli va obunachilarni jalb qiladigan kontent yaratish — ko'p vaqt va ijodiy kuch talab qiladi.

**Telegram AI Post Generator** aynan shu muammoni hal qiladi:

- ✍️ **Vaqtni tejaydi** — kontent yozish soatlari o'rniga, bot postni soniyalar ichida yaratadi.
- 🧠 **Professional yondashuv** — postlar marketing qoidalariga asoslangan: kuchli hook, qimmatli mazmun va harakatga chaqiruv.
- 🌍 **Ko'p tilli** — O'zbek, Ingliz va Rus tillarida birdek sifatli kontent.
- 📚 **Tarix va saqlash** — barcha yaratilgan postlar SQLite bazasida saqlanadi, istalgan payt qayta ko'rish mumkin.
- 🚀 **Nashr holati va rejalashtirish** — postlarni nashr etilgan deb belgilash yoki rejalashtirish imkoniyati.
- 🛡️ **Admin Panel** — bot egasi uchun to'liq boshqaruv: statistika, broadcast, ban tizimi.

Bu loyiha — **kontent yaratish jarayonini avtomatlashtiruvchi shaxsiy AI kontent yordamchingiz**.

---

## ✨ Asosiy xususiyatlar (Afzalliklari)

### 🎯 AI post generatsiyasi
- Istalgan mavzu bo'yicha **2 xil uslubda** post yaratadi:
  - 📊 **Professional** — rasmiy, fakt va statistikaga asoslangan, raqamlar va foizlar bilan boyitilgan.
  - 📖 **Hikoyaviy (Storytelling)** — hissiy, shaxsiy tajriba va hayotiy vaziyatlar orqali hikoya qiluvchi.
- Har bir post tuzilgan holda keladi: **HOOK → CONTENT → CTA**.
- Emoji bilan boyitilgan, Telegram formatiga mos kontent.

### ⚙️ Sozlamalar (Settings)
- 📏 **Post uzunligi** — Qisqa / O'rta / Uzoq.
- 🎭 **Ohang** — Standart / Professional / Do'stona / Kulgili / Hashamatli.
- 👥 **Maqsadli auditoriya** — Umumiy, Talabalar, Biznes egalari, Dasturchilar, Ayollar, Yoshlar, Ota-onalar, o'zingiz yozasiz yoki 🧹 tozalaysiz (umumiy o'quvchilarga qaytarish).
- Har bir foydalanuvchi uchun sozlamalar alohida saqlanadi (`/settings`).

### 🎣 Post bilan ishlash imkoniyatlari
Har bir post tugmalar bilan keladi:

| Tugma | Vazifasi |
|---|---|
| 🚀 **Nashr etish** | Postni nashr etilgan deb belgilaydi |
| ⏰ **Rejalashtirish** | Tayyor vaqt (08:00–21:00) yoki maxsus vaqt (`HH:MM`, `tomorrow HH:MM`) |
| 🔄 **Qayta yozish** | Postni boshqa variantda qayta yaratadi |
| 🎣 **Hooklar** | Mavzu bo'yicha 5 ta yangi hook yaratadi |
| 🏷️ **Hashtaglar** | Post uchun avtomatik hashtaglar yaratadi |
| ⭐ **Favorit** | Postni favoritlarga qo'shadi/olib tashlaydi |
| 📄 **MD** | Bitta postni Markdown fayl sifatida yuklab oladi |

### 📚 Postlar tarixi va boshqaruv
- Barcha yaratilgan postlar **SQLite** ma'lumotlar bazasida saqlanadi.
- `/history` — sahifalangan tarix (◀️ ▶️ navigatsiya), postlarni ko'rish, favorit, o'chirish.
- `/favorites` — faqat ⭐ favorit postlar.
- `/export` — barcha postlarni Markdown fayl sifatida yuklab olish.

### 🌐 Ko'p tillilik (i18n)
- 🇺🇿 **O'zbekcha** (standart)
- 🇬🇧 **Ingliz tili**
- 🇷🇺 **Rus tili**
- Foydalanuvchi `/language` buyrug'i bilan tilni istalgan payt o'zgartira oladi — tanlov har bir foydalanuvchi uchun alohida saqlanadi.

### 🛡️ Admin Panel (bot egasi uchun)
- `/admin` — chiroyli inline-menu: Statistika, Foydalanuvchilar, Broadcast, Ban, Unban.
- `/stats` — to'liq statistika: jami foydalanuvchilar, postlar, bugungi postlar, nashr etilgan, rejalashtirilgan, ban qilinganlar, uptime.
- `/users` — ro'yxatdan o'tganlar, bugun va shu hafta qo'shilganlar.
- `/broadcast` — barcha foydalanuvchilarga ommaviy xabar (progress bilan, ✅/❌ hisobot).
- `/ban` / `/unban` — foydalanuvchini bloklash/ochish (ma'lumotlar bazasida saqlanadi).
- Ban qilingan foydalanuvchi **hech qanday buyruqni ishlata olmaydi**.

### 🛡️ Ishonchlilik va barqarorlik
- **Ikki model tizimi (Fallback)**: asosiy model `llama-3.3-70b-versatile` band bo'lsa, zaxira model `llama-3.1-8b-instant` avtomatik ishga tushadi.
- **Telegram API retry/backoff**: tarmoq xatoliklarida so'rovlar eksponensial kutish bilan (1s → 2s → 4s) qayta uriniladi.
- **Aqlli xatolik tizimi**: har bir xato turi (rate limit, API kalit, tarmoq, model topilmadi va h.k.) uchun foydalanuvchiga tushunarli, chiroyli xabar ko'rsatiladi.

### ⏰ Rejalashtirish (Scheduler)
- Postlar tayyor vaqtga (08:00, 12:00, 15:00, 18:00, 21:00) yoki maxsus vaqtga (`HH:MM` / `tomorrow HH:MM`) rejalashtiriladi.
- **Cron job** har daqiqada rejalashtirilgan postlarni tekshiradi va muddati yetganlarini avtomatik nashr etilgan deb belgilaydi.

> 📌 **Eslatma:** Hozirgi versiyada "nashr etish" postni kanalga yuborishni emas, balki nashr holatini bazada belgilashni anglatadi. Kanala avtomatik yuborish funksiyasi keyingi versiyalarda qo'shilishi mumkin.

### 🎛️ Interaktiv tugmalar (Inline Keyboard)
- Post yaratilgandan so'ng boshqaruv paneli: **Qayta yaratish**, **Yangi mavzu**, **Yopish**.
- Tasdiqlash dialoglari (masalan, postni o'chirishdan oldin).

### 🖥️ Express monitoring serveri
- `/` — sog'liqni tekshirish (health check) endpoint.
- `/health` — bot holati, ishlatilayotgan model, zaxira model, adminlar soni, uptime va xotira ishlatilishi haqida ma'lumot.

### 🛑 Graceful Shutdown
- SIGINT/SIGTERM signallarida bot va server toza tarzda to'xtatiladi.
- Xatoliklarni aniq diagnostika qiluvchi, tushunarli loglar (Uzbek tilida).

---

## 🛠 Texnologiyalar (Tech Stack)

| Texnologiya | Vazifasi |
|---|---|
| [GrammY](https://grammy.dev/) | Telegram Bot framework |
| [Groq API](https://groq.com/) (OpenAI SDK) | AI model xizmati |
| Llama 3.3 70B Versatile | Asosiy AI model |
| Llama 3.1 8B Instant | Zaxira (fallback) AI model |
| [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) | Lokal ma'lumotlar bazasi (SQLite) |
| [Express](https://expressjs.com/) | Monitoring/health-check server |
| [node-cron](https://www.npmjs.com/package/node-cron) | Rejalashtirilgan postlar uchun cron job |
| [dotenv](https://www.npmjs.com/package/dotenv) | Environment o'zgaruvchilarini boshqarish |
| Node.js (ES Modules) | Rivojlantirish muhiti |

---

## 📁 Loyiha tuzilishi

```
Plaintext/
├── src/                      # 🚀 Asosiy (yangi) versiya — npm start shuni ishlatadi
│   ├── index.js              # Kirish nuqtasi: Express server + botni ishga tushirish
│   ├── ai/
│   │   ├── client.js         # Groq AI call + fallback tizimi
│   │   ├── prompts.js        # AI uchun prompt builderlar
│   │   └── response.js       # AI javoblarini parse qilish
│   ├── bot/
│   │   ├── admin.js          # 🛡️ Admin panel: buyruqlar + klaviatura + broadcast
│   │   ├── callbacks.js      # Barcha inline tugmalar + matn handleri
│   │   ├── commands.js       # Foydalanuvchi buyruqlari (/start, /post, /settings ...)
│   │   ├── generation.js     # Post generatsiya oqimlari
│   │   ├── history.js        # Postlar tarixi (pagination)
│   │   ├── keyboards.js      # Barcha inline klaviaturalar
│   │   ├── middleware.js     # Foydalanuvchi ro'yxati + ban tekshiruvi
│   │   ├── scheduler.js      # Cron: rejalashtirilgan postlar
│   │   └── state.js          # Kutilayotgan matn holatlari (vaqt, auditoriya ...)
│   ├── config/
│   │   ├── env.js            # .env konfiguratsiyasi + ADMIN_IDS
│   │   └── models.js         # AI model sozlamalari
│   ├── db/
│   │   ├── database.js       # SQLite ulanishi + jadvallar + migratsiyalar
│   │   └── repositories.js   # Baza so'rovlari (posts, settings, users)
│   ├── i18n/
│   │   ├── index.js          # Til tizimi (t, getLang)
│   │   └── strings.js        # Barcha matnlar (uz / en / ru)
│   └── utils/
│       ├── errors.js         # Xatolik turlari va retry qoidalari
│       ├── export.js         # Markdown eksport
│       ├── logger.js         # Chiroyli rangli loglar
│       ├── text.js           # Matn yordamchilari (escape, sanitize)
│       └── validate.js       # Validatsiya (mavzu, vaqt, sahifa ...)
├── bot.js                    # (Legacy) Eski monolit versiya — o'zgartirilmaydi
├── index.js                  # (Legacy) Eski kirish nuqtasi
├── package.json              # Loyiha konfiguratsiyasi va bog'liqliklar
├── .env                      # Maxfiy kalitlar (git-ignore qilingan)
├── .gitignore                # Gitdan chiqarib tashlanadigan fayllar
└── posts.db                  # SQLite ma'lumotlar bazasi (avtomatik yaratiladi)
```

---

## 🚀 O'rnatish va ishga tushirish

### 1. Talablar
- [Node.js](https://nodejs.org/) 18+ (ES Modules uchun, tavsiya etiladi: so'nggi LTS versiyasi)
- Telegram bot tokeni ([@BotFather](https://t.me/BotFather) orqali olinadi)
- Groq API kaliti ([console.groq.com](https://console.groq.com) dan olinadi)

### 2. O'rnatish

```bash
# Bog'liqliklarni o'rnatish
npm install

# .env faylini yaratish (quyidagi bo'limdagi namunaga qarang)
```

### 3. Konfiguratsiya (`.env`)

```env
# ─── Majburiy ──────────────────────────────────────────────
# Telegram bot tokeni (BotFatherdan)
TELEGRAM_BOT_TOKEN=your_telegram_bot_token

# Groq API kaliti
GROQ_API_KEY=your_groq_api_key

# ─── Ixtiyoriy ─────────────────────────────────────────────
# Standart til: uz | en | ru
DEFAULT_LANG=uz

# Ma'lumotlar bazasi yo'li
DATABASE_PATH=./posts.db

# Server porti
PORT=8000

# 🛡️ Administratorlar (vergul bilan ajratilgan Telegram ID lar)
# Masalan: ADMIN_IDS=123456789,987654321
ADMIN_IDS=

# AI modellari (ixtiyoriy, standartga qoldirsa bo'ladi)
GROQ_MODEL=llama-3.3-70b-versatile
GROQ_FALLBACK_MODEL=llama-3.1-8b-instant

# Tarix sahifa hajmi (ixtiyoriy, standart: 5)
# HISTORY_PAGE_SIZE=5

# Mavzu maksimal uzunligi (ixtiyoriy, standart: 400)
# MAX_TOPIC_LENGTH=400
```

### 4. Ishga tushirish

```bash
npm start          # Botni ishga tushirish (src/index.js — yangi versiya)
npm run dev        # Rivojlantirish rejimi (auto-restart bilan)
npm run bot        # Botni ishga tushirish (xuddi npm start)
npm run start:legacy   # Eski monolit versiyani ishga tushirish (index.js)
```

---

## 📖 Foydalanish (Bot buyruqlari)

### 👤 Foydalanuvchi buyruqlari

| Buyruq | Vazifasi |
|---|---|
| `/start` | Botni ishga tushirish va salomlashuv |
| `/post <mavzu>` | Mavzu bo'yicha post yaratish (masalan: `/post Motivatsiya haqida`) |
| `/history` | Yaratilgan postlar tarixini ko'rish (sahifalangan) |
| `/favorites` | ⭐ Favorit postlar ro'yxati |
| `/settings` | Post sozlamalari (uzunlik, ohang, auditoriya) |
| `/export` | Barcha postlarni Markdown fayl sifatida yuklab olish |
| `/language` | Tilni o'zgartirish (🇺🇿 / 🇬🇧 / 🇷🇺) |
| `/help` | Yordam va buyruqlar ro'yxati |

> 💡 **Oddiy matn yozish ham ishlaydi!** `/post` buyrug'isiz ham istalgan mavzuni yozib yuborsangiz, bot post yaratadi.

### 🛡️ Admin buyruqlari (faqat `ADMIN_IDS` dagi foydalanuvchilar uchun)

| Buyruq | Vazifasi |
|---|---|
| `/admin` | Chiroyli Admin Panel menyusini ochadi (Inline Keyboard) |
| `/stats` | Bot statistikasi: jami foydalanuvchilar, postlar, bugungi postlar, nashr etilgan, rejalashtirilgan, ban qilinganlar, uptime |
| `/users` | Ro'yxatdan o'tganlar, bugun va shu hafta qo'shilganlar |
| `/broadcast <matn>` | Xabarni barcha foydalanuvchilarga yuboradi (progress bilan, ✅/❌ hisobot) |
| `/ban <user_id>` | Foydalanuvchini ban qiladi (botdan foydalana olmaydi) |
| `/unban <user_id>` | Bandan chiqaradi |

> 🔒 **Xavfsizlik:** Admin bo'lmagan foydalanuvchi bu buyruqlarni ishlatsa, **"❌ You are not authorized"** xabari oladi. Ban qilingan foydalanuvchilar barcha buyruqlardan to'siladi.

### 📝 Admin panel ishlatish bo'yicha qo'llanma

1. `.env` faylida o'z Telegram ID ingizni yozing: `ADMIN_IDS=123456789`
   - Telegram ID ni [@userinfobot](https://t.me/userinfobot) dan olishingiz mumkin.
2. Botni qayta ishga tushiring.
3. Botga `/admin` yuboring — Admin Panel ochiladi.
4. `/broadcast Xabar matni` — ommaviy xabar yuborish.
5. `/ban 123456789` — foydalanuvchini bloklash (ID raqamli bo'lishi shart).

### Ish jarayoni:
1. Botga istalgan mavzuni yozasiz
2. AI 2 xil uslubda post tayyorlaydi (Professional + Hikoyaviy)
3. Har bir post tugmalar bilan keladi: **🚀 Nashr etish**, **⏰ Rejalashtirish**, **🔄 Qayta yozish**, **🎣 Hooklar**, **🏷️ Hashtaglar**, **⭐ Favorit**, **📄 MD**
4. Postlarni boshqarish paneli: **🔄 Qayta yaratish**, **✏️ Yangi mavzu**, **❌ Yopish**

---

## 🔌 API Endpointlar

| Endpoint | Tavsif |
|---|---|
| `GET /` | Status: `ok` — server ishlayotganini tekshirish |
| `GET /health` | Bot holati: model, zaxira model, adminlar soni, uptime, xotira ishlatilishi |

---

## 🗄 Ma'lumotlar bazasi

SQLite bazasida **uchta jadval** mavjud (eski bazalar avtomatik yangilanadi — ma'lumot yo'qolmaydi):

**`posts`** — yaratilgan barcha postlar:
- `id`, `user_id`, `topic`, `style`, `hook`, `content`, `cta`, `lang`, `created_at`, `scheduled_for`, `is_published`, `favorite`, `hashtags`

**`user_settings`** — foydalanuvchi sozlamalari:
- `user_id`, `lang`, `created_at`, `post_length`, `tone`, `audience`

**`users`** — foydalanuvchilar ro'yxati (statistika, ban, broadcast uchun):
- `user_id`, `first_name`, `username`, `is_banned`, `created_at`, `last_seen_at`

> 🗂 Migratsiyalar avtomatik: bot birinchi ishga tushganda mavjud bazaga yangi ustunlar/jadvallar qo'shiladi, eski ma'lumotlar saqlanib qoladi.

---

## ⚙️ Xatoliklarni bartaraf etish (Troubleshooting)

| Muammo | Yechim |
|---|---|
| `TELEGRAM_BOT_TOKEN noto'g'ri` | Tokenni @BotFather orqali yangilang |
| Bot ishga tushmayapti (409 Conflict) | Bot boshqa joyda ishlayotgan bo'lishi mumkin — boshqa instance'ni to'xtating |
| AI xizmati band (503) | Bir necha daqiqa kutib qayta urinib ko'ring |
| `posts.db` ochilmayapti | DATABASE_PATH papkasi mavjudligini tekshiring |
| `/admin` ishlamayapti | `ADMIN_IDS` ni `.env` ga to'g'ri yozganingizni tekshiring va botni qayta ishga tushiring |
| `/admin` "Siz administrator emassiz" deydi | Sizning Telegram ID ingiz `ADMIN_IDS` da emas — [@userinfobot](https://t.me/userinfobot) dan ID ni oling |
| Broadcast 100% muvaffaqiyatsiz | Xabar 4096 belgidan oshmaganini va foydalanuvchilar botni bloklamaganini tekshiring |

---

## 🔒 Xavfsizlik

- Maxfiy kalitlar faqat `.env` faylida saqlanadi (`.gitignore`'ga kiritilgan).
- **Admin buyruqlari** faqat `ADMIN_IDS` ro'yxatidagi foydalanuvchilarga ochiq — boshqa hech kim `/admin`, `/stats`, `/broadcast`, `/ban`, `/unban` ni ishlata olmaydi.
- **Ban tizimi**: ban qilingan foydalanuvchilar barcha buyruqlar va tugmalardan to'siladi (global middleware).
- Foydalanuvchi ma'lumotlari har bir foydalanuvchi uchun alohida saqlanadi.
- Broadcast paytida flood xavfini kamaytirish uchun yuborishlar orasida kichik pauza qo'yilgan.

---

## 📄 Litsenziya

MIT

---

## 🎉 Xulosa

**Telegram AI Post Generator** — bu nafaqat oddiy bot, balki kontent yaratish jarayonini to'liq avtomatlashtiruvchi kuchli vositadir. Sun'iy intellekt, ko'p tillilik, ishonchli fallback tizimi, sozlamalar, favoritlar, eksport va to'liq **Admin Panel** (statistika, broadcast, ban tizimi) bilan u har qanday Telegram kanal egasi uchun ajralmas yordamchiga aylanishi mumkin. 🚀
