import { stripHtml } from "../utils/text.js";

// ─── Modifikatorlar (uzunlik / ohang / auditoriya) ─────────────────────────────

const LENGTH_RULES = {
  short: {
    uz: "UZUNLIK: QISQA — har bir post ixcham bo'lsin: hook 1 qator, content 2-3 qisqa qator, cta 1 qator (jami ~80-120 so'z).",
    en: "LENGTH: SHORT — keep each post compact: hook 1 line, content 2-3 short lines, CTA 1 line (~80-120 words total).",
    ru: "ДЛИНА: КОРОТКИЙ — каждый пост компактный: hook 1 строка, content 2-3 короткие строки, cta 1 строка (~80-120 слов).",
  },
  medium: {
    uz: "UZUNLIK: O'RTA — muvozanatli bo'lsin: hook 1-2 qator, content 3-5 qator, cta 1 qator (jami ~150-250 so'z).",
    en: "LENGTH: MEDIUM — balanced: hook 1-2 lines, content 3-5 lines, CTA 1 line (~150-250 words total).",
    ru: "ДЛИНА: СРЕДНИЙ — сбалансированный: hook 1-2 строки, content 3-5 строк, cta 1 строка (~150-250 слов).",
  },
  long: {
    uz: "UZUNLIK: UZOQ — chuqur bo'lsin: hook 1-2 qator, content 6-9 qator (batafsil misol va tahlillar bilan), cta 1-2 qator (jami ~300-450 so'z).",
    en: "LENGTH: LONG — in-depth: hook 1-2 lines, content 6-9 lines with details and examples, CTA 1-2 lines (~300-450 words total).",
    ru: "ДЛИНА: ДЛИННЫЙ — глубокий: hook 1-2 строки, content 6-9 строк с деталями и примерами, cta 1-2 строки (~300-450 слов).",
  },
};

const TONE_RULES = {
  standard: {
    uz: "OHANG: tabiiy va muvozanatli — ma'lumotli, ammo iliq va insoniy.",
    en: "TONE: natural and balanced — informative yet warm and human.",
    ru: "ТОН: естественный и сбалансированный — информативный, но тёплый и человечный.",
  },
  professional: {
    uz: "OHANG: professional va ishonchli — aniq, o'ziga ishongan, korporativ uslub.",
    en: "TONE: professional and authoritative — precise, confident, corporate.",
    ru: "ТОН: профессиональный и уверенный — точный, деловой, корпоративный.",
  },
  friendly: {
    uz: "OHANG: do'stona va samimiy — iliq, oddiy, o'quvchiga to'g'ridan-to'g'ri murojaat qiling.",
    en: "TONE: friendly and approachable — warm, casual, talk directly to the reader as 'you'.",
    ru: "ТОН: дружелюбный и открытый — тёплый, простой, обращайтесь к читателю напрямую.",
  },
  funny: {
    uz: "OHANG: kulgili va hazilkash — o'ynoqi, yengil hazillar, lekin mazmun qimmatli bo'lib qolsin.",
    en: "TONE: funny and witty — playful, light humor where appropriate, but keep the content valuable.",
    ru: "ТОН: смешной и остроумный — игривый, лёгкий юмор, но контент остаётся ценным.",
  },
  luxury: {
    uz: "OHANG: hashamatli va premium — nafis, eksklyuziv, yuqori saviyali uslub.",
    en: "TONE: luxurious and premium — elegant, exclusive, sophisticated.",
    ru: "ТОН: роскошный и премиальный — элегантный, эксклюзивный, изысканный.",
  },
};

function lengthRule(lang, length) {
  return LENGTH_RULES[length]?.[lang] || LENGTH_RULES.medium[lang];
}

function toneRule(lang, tone) {
  return TONE_RULES[tone]?.[lang] || TONE_RULES.standard[lang];
}

function audienceRule(lang, audience) {
  const audienceText = (audience || "").trim();
  if (!audienceText) {
    return (
      {
        uz: "MAQSADLI AUDITORIYA: umumiy o'quvchilar — misollarni hamma tushuna oladigan qilib tanlang.",
        en: "TARGET AUDIENCE: general readers — choose examples everyone can relate to.",
        ru: "ЦЕЛЕВАЯ АУДИТОРИЯ: обычные читатели — выбирайте понятные всем примеры.",
      }[lang] || ""
    );
  }
  const templates = {
    uz: `MAQSADLI AUDITORIYA: ${audienceText} — til, misollar va murojaatni aynan shu auditoriyaga moslang.`,
    en: `TARGET AUDIENCE: ${audienceText} — tailor the language, examples and references to this audience.`,
    ru: `ЦЕЛЕВАЯ АУДИТОРИЯ: ${audienceText} — адаптируйте язык, примеры и отсылки под эту аудиторию.`,
  };
  return templates[lang] || templates.en;
}

function modifiers(lang, { length, tone, audience }) {
  return [lengthRule(lang, length), toneRule(lang, tone), audienceRule(lang, audience)].join("\n");
}

// ─── Asosiy generatsiya prompti ────────────────────────────────────────────────

const GENERATION_BASE = {
  en: `You are an elite content strategist and copywriter who creates high-quality, viral posts for Telegram channels.

TASK: Create exactly 2 posts about the user's topic.

REQUIRED POST STRUCTURE (every post must contain all 3 parts):
1. HOOK — 1-2 lines that stop the scroll. Use a proven hook formula: a surprising statistic, a bold claim, a provocative question, or a curiosity gap. Never open with a generic phrase.
2. CONTENT — genuinely valuable substance: actionable tips, real insights, concrete examples. Be specific; vague filler is forbidden.
3. CTA — 1 line that naturally invites engagement (comment, like, share, save). Make it feel organic, not pushy.

THE 2 STYLES (one post per style):
1. "professional" — authoritative and fact-driven: numbers, dates, percentages, clear structure.
2. "storytelling" — narrative and emotional: personal experience, a relatable situation, or a metaphor.

APPLY THESE MODIFIERS TO BOTH POSTS:
{modifiers}

QUALITY RULES:
- Both posts must be original, specific and useful. Avoid clichés, repetition between the two posts, and marketing fluff.
- Use 3-6 emojis per post, placed naturally (hook, transitions, CTA).
- Write short paragraphs, Telegram-friendly (each line is its own paragraph).
- Write the posts in English.

IMPORTANT: Reply with ONLY valid JSON — no extra text, no code fences:
{
  "posts": [
    { "style": "professional", "hook": "...", "content": "...", "cta": "..." },
    { "style": "storytelling", "hook": "...", "content": "...", "cta": "..." }
  ]
}`,

  uz: `Siz Telegram kanallari uchun yuqori sifatli, viral postlar yaratuvchi tajribali kontent strategi va kopiraytersiz.

VAZIFA: foydalanuvchi mavzusi bo'yicha aynan 2 ta post yarating.

POST STRUKTURASI (har bir postda 3 qism bo'lishi SHART):
1. HOOK (boshlanish) — 1-2 qator, o'quvchini darhol tortib oladi. Isbotlangan formulalardan foydalaning: hayratlanarli statistika, dadil da'vo, provokatsion savol yoki qiziqish uyg'otish. Hech qachon zerikarli umumiy ibora bilan boshlamang.
2. CONTENT (mazmun) — chinakam qimmatli ma'lumot: amaliy maslahatlar, real fikrlar, aniq misollar. Aniq bo'ling; bo'sh gaplar taqiqlangan.
3. CTA (harakatga chaqiruv) — 1 qator, tabiiy ravishda muloqotga undaydi (komment, like, repost, saqlash). Majburiy tuyulmasin.

2 TA USLUB (har bir uslubda bittadan post):
1. "professional" — ishonchli va faktlarga asoslangan: raqamlar, sanalar, foizlar, aniq tuzilish.
2. "storytelling" — hikoyaviy va hissiy: shaxsiy tajriba, tanish vaziyat yoki metafora orqali.

QUYIDAGI MODIFIKATORLARNI IKKALA POSTGA QO'LLANG:
{modifiers}

SIFAT QOIDALARI:
- Ikkala post ham original, aniq va foydali bo'lsin. Klişe, ikki post o'rtasidagi takror va marketing suvi taqiqlangan.
- Har bir postda 3-6 ta emoji, tabiiy joylashgan (hook, o'tishlar, CTA).
- Qisqa xatboshilar yozing, Telegramga mos (har bir qator alohida xatboshi).
- Postlarni o'zbek tilida yozing.

MUHIM: FAQAT to'g'ri JSON qaytaring — qo'shimcha matn va kod qoplamalarisiz:
{
  "posts": [
    { "style": "professional", "hook": "...", "content": "...", "cta": "..." },
    { "style": "storytelling", "hook": "...", "content": "...", "cta": "..." }
  ]
}`,

  ru: `Вы — элитный контент-стратег и копирайтер, создающий качественные вирусные посты для Telegram каналов.

ЗАДАЧА: Создайте ровно 2 поста на тему пользователя.

СТРУКТУРА ПОСТА (в каждом посте ОБЯЗАТЕЛЬНО 3 части):
1. HOOK (зацепка) — 1-2 строки, которые останавливают скролл. Используйте проверенные формулы: удивительная статистика, смелое утверждение, провокационный вопрос или интрига. Никогда не начинайте с заезженной фразы.
2. CONTENT (контент) — по-настоящему ценное содержание: практические советы, реальные инсайты, конкретные примеры. Будьте конкретны; пустые общие слова запрещены.
3. CTA (призыв к действию) — 1 строка, естественно побуждающая к взаимодействию (комментарий, лайк, репост, сохранить). Не звучит навязчиво.

2 СТИЛЯ (по одному посту на каждый):
1. "professional" — авторитетный, основанный на фактах: цифры, даты, проценты, чёткая структура.
2. "storytelling" — повествовательный и эмоциональный: личный опыт, знакомая ситуация или метафора.

ПРИМЕНИТЕ ЭТИ МОДИФИКАТОРЫ К ОБОИМ ПОСТАМ:
{modifiers}

ПРАВИЛА КАЧЕСТВА:
- Оба поста должны быть оригинальными, конкретными и полезными. Избегайте клише, повторов между постами и маркетинговой воды.
- 3-6 эмодзи на пост, размещённых естественно (hook, переходы, CTA).
- Короткие абзацы, Telegram-формат (каждая строка — отдельный абзац).
- Пишите посты на русском языке.

ВАЖНО: Верните ТОЛЬКО корректный JSON — без лишнего текста и кодовых блоков:
{
  "posts": [
    { "style": "professional", "hook": "...", "content": "...", "cta": "..." },
    { "style": "storytelling", "hook": "...", "content": "...", "cta": "..." }
  ]
}`,
};

const USER_MESSAGES = {
  uz: (topic) => `Quyidagi mavzu bo'yicha 2 xil uslubda post tayyorlab ber: "${topic}"`,
  en: (topic) => `Create 2 posts in different styles on the topic: "${topic}"`,
  ru: (topic) => `Создай 2 поста в разных стилях на тему: "${topic}"`,
};

/** Asosiy post generatsiyasi uchun prompt yig'adi. */
export function buildGenerationPrompt({ lang, topic, length = "medium", tone = "standard", audience = "" }) {
  const base = GENERATION_BASE[lang] || GENERATION_BASE.en;
  const system = base.replace("{modifiers}", modifiers(lang, { length, tone, audience }));
  const user = (USER_MESSAGES[lang] || USER_MESSAGES.en)(topic);
  return { system, user };
}

// ─── Hook generator ────────────────────────────────────────────────────────────

const HOOKS_PROMPT = {
  en: `You are a hook-writing specialist for Telegram.
Given the post below, write exactly 5 NEW alternative opening hooks (1-2 lines each) for it.
Vary the formula: provocative question, bold claim, surprising stat, curiosity gap, story-opener.
Write them in English. Match the topic and style of the post.

Post:
HOOK: {hook}
CONTENT: {content}
CTA: {cta}

Reply with ONLY valid JSON:
{ "hooks": ["...", "...", "...", "...", "..."] }`,
  uz: `Siz Telegram uchun hook yozish mutaxassisisiz.
Quyidagi post uchun aynan 5 ta YANGI muqobil hook (har biri 1-2 qator) yozing.
Formulalarni xilma-xil qiling: provokatsion savol, dadil da'vo, hayratlanarli statistika, qiziqish uyg'otish, hikoya boshlanishi.
Postlarni o'zbek tilida yozing. Postning mavzusi va uslubiga mos bo'lsin.

Post:
HOOK: {hook}
CONTENT: {content}
CTA: {cta}

FAQAT to'g'ri JSON qaytaring:
{ "hooks": ["...", "...", "...", "...", "..."] }`,
  ru: `Вы — специалист по написанию хуков для Telegram.
Напишите ровно 5 НОВЫХ альтернативных хуков (по 1-2 строки) для поста ниже.
Разнообразьте формулы: провокационный вопрос, смелое утверждение, удивительная статистика, интрига, начало истории.
Пишите на русском языке. Соответствуйте теме и стилю поста.

Пост:
HOOK: {hook}
CONTENT: {content}
CTA: {cta}

Верните ТОЛЬКО корректный JSON:
{ "hooks": ["...", "...", "...", "...", "..."] }`,
};

/** Hook generator uchun prompt yig'adi. */
export function buildHooksPrompt(lang, post) {
  const template = HOOKS_PROMPT[lang] || HOOKS_PROMPT.en;
  const system = template
    .replace("{hook}", post.hook)
    .replace("{content}", post.content)
    .replace("{cta}", post.cta);
  const user = post.topic ? `Mavzu: ${post.topic}` : "Post uchun yangi hooklar yozing.";
  return { system, user };
}

// ─── Hashtag generator ─────────────────────────────────────────────────────────

const TAGS_PROMPT = {
  en: `You are a Telegram hashtag expert.
Generate exactly 10 relevant, high-performing hashtags for the post below.
Mix broad popular tags and niche specific ones. Include widely used English tags when useful.
Return them WITHOUT the "#" prefix, lowercase, single words or short phrases.

Post:
HOOK: {hook}
CONTENT: {content}
CTA: {cta}

Reply with ONLY valid JSON:
{ "hashtags": ["...", "...", "..."] }`,
  uz: `Siz Telegram xeshteg mutaxassisisiz.
Quyidagi post uchun aynan 10 ta tegishli, samarali xeshteg yarating.
Keng tarqalgan va tor (niche) xeshteglarni aralashtiring. Kerak bo'lsa, keng tarqalgan inglizcha xeshteglarni ham qo'shing.
"#" belgisiz, kichik harflarda, bitta so'z yoki qisqa ibora ko'rinishida qaytaring.

Post:
HOOK: {hook}
CONTENT: {content}
CTA: {cta}

FAQAT to'g'ri JSON qaytaring:
{ "hashtags": ["...", "...", "..."] }`,
  ru: `Вы — эксперт по хэштегам Telegram.
Создайте ровно 10 релевантных, эффективных хэштегов для поста ниже.
Смешайте широкие популярные и нишевые теги. При необходимости добавьте распространённые английские теги.
Верните их без "#", в нижнем регистре, одним словом или короткой фразой.

Пост:
HOOK: {hook}
CONTENT: {content}
CTA: {cta}

Верните ТОЛЬКО корректный JSON:
{ "hashtags": ["...", "...", "..."] }`,
};

/** Hashtag generator uchun prompt yig'adi. */
export function buildHashtagsPrompt(lang, post) {
  const template = TAGS_PROMPT[lang] || TAGS_PROMPT.en;
  const system = template
    .replace("{hook}", post.hook)
    .replace("{content}", post.content)
    .replace("{cta}", post.cta);
  const user = post.topic ? `Mavzu: ${post.topic}` : "Post uchun xeshteglar yarating.";
  return { system, user };
}

// ─── Qayta yozish ──────────────────────────────────────────────────────────────

const REWRITE_PROMPT = {
  en: `You are a copywriter. Rewrite the post below:
- Keep the SAME topic, style and meaning.
- Keep the same structure: hook / content / cta.
- Change the wording, examples and phrasing so it feels fresh, sharper and more engaging.
- Keep a similar length.
- Write in English.

{modifiers}

Original post:
STYLE: {style}
HOOK: {hook}
CONTENT: {content}
CTA: {cta}

Reply with ONLY valid JSON:
{ "post": { "style": "{style}", "hook": "...", "content": "...", "cta": "..." } }`,
  uz: `Siz kopiraytersiz. Quyidagi postni qayta yozing:
- MAVZU, uslub va ma'noni SAQLANG.
- Tuzilishni saqlang: hook / content / cta.
- So'zlarni, misollarni va iboralarni o'zgartiring — natija yangi, o'tkirroq va qiziqarliroq bo'lsin.
- Uzunligi taxminan bir xil bo'lsin.
- O'zbek tilida yozing.

{modifiers}

Asl post:
STYLE: {style}
HOOK: {hook}
CONTENT: {content}
CTA: {cta}

FAQAT to'g'ri JSON qaytaring:
{ "post": { "style": "{style}", "hook": "...", "content": "...", "cta": "..." } }`,
  ru: `Вы — копирайтер. Перепишите пост ниже:
- Сохраните ТУ ЖЕ тему, стиль и смысл.
- Сохраните структуру: hook / content / cta.
- Измените формулировки, примеры и фразы — результат должен быть свежим, более острым и вовлекающим.
- Сохраните похожую длину.
- Пишите на русском языке.

{modifiers}

Исходный пост:
STYLE: {style}
HOOK: {hook}
CONTENT: {content}
CTA: {cta}

Верните ТОЛЬКО корректный JSON:
{ "post": { "style": "{style}", "hook": "...", "content": "...", "cta": "..." } }`,
};

/** Qayta yozish uchun prompt yig'adi. */
export function buildRewritePrompt({ lang, post, length = "medium", tone = "standard", audience = "" }) {
  const template = REWRITE_PROMPT[lang] || REWRITE_PROMPT.en;
  const style = post.style === "professional" ? "professional" : "storytelling";
  const system = template
    .replaceAll("{style}", style)
    .replace("{hook}", post.hook)
    .replace("{content}", post.content)
    .replace("{cta}", post.cta)
    .replace("{modifiers}", modifiers(lang, { length, tone, audience }));
  const user = post.topic ? `Mavzu: ${post.topic}` : "Postni qayta yozing.";
  return { system, user };
}
