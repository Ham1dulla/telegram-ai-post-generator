import { stripJsonFences } from "../utils/text.js";

/** AI javobidagi JSON ni xavfsiz parse qiladi. */
function parseJson(text) {
  const cleaned = stripJsonFences(text || "");
  if (!cleaned) throw new Error("AI bo'sh javob qaytardi");
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error("AI javobini JSON formatida tahlil qilib bo'lmadi");
  }
}

function cleanField(value, max = 4000) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function normalizeStyle(style) {
  return style === "professional" ? "professional" : "storytelling";
}

/** Generatsiya javobidan 2 ta postni ajratadi va tozalaydi. */
export function parsePosts(text) {
  const data = parseJson(text);
  const posts = Array.isArray(data?.posts) ? data.posts : null;
  if (!posts || posts.length < 2) {
    throw new Error("AI dan noto'g'ri formatda javob keldi");
  }
  return posts.slice(0, 2).map((p) => ({
    style: normalizeStyle(p.style),
    hook: cleanField(p.hook),
    content: cleanField(p.content),
    cta: cleanField(p.cta),
  }));
}

/** Qayta yozish javobidan bitta postni ajratadi. */
export function parseSinglePost(text) {
  const data = parseJson(text);
  const post = data?.post || data?.posts?.[0];
  if (!post) throw new Error("AI dan noto'g'ri formatda javob keldi");
  return {
    style: normalizeStyle(post.style),
    hook: cleanField(post.hook),
    content: cleanField(post.content),
    cta: cleanField(post.cta),
  };
}

/** Hook generator javobidan 5 ta hookni ajratadi. */
export function parseHooks(text) {
  const data = parseJson(text);
  const hooks = Array.isArray(data?.hooks)
    ? data.hooks.map((h) => cleanField(h, 500)).filter(Boolean)
    : [];
  if (hooks.length === 0) throw new Error("AI dan noto'g'ri formatda javob keldi");
  return hooks.slice(0, 5);
}

/** Hashtag generator javobidan xeshteglarni ajratadi. */
export function parseHashtags(text) {
  const data = parseJson(text);
  const tags = Array.isArray(data?.hashtags)
    ? data.hashtags.map((h) => cleanField(h, 80)).filter(Boolean)
    : [];
  if (tags.length === 0) throw new Error("AI dan noto'g'ri formatda javob keldi");
  return tags.slice(0, 12);
}
