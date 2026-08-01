import { tLang } from "../i18n/index.js";
import { stripHtml } from "./text.js";

/**
 * Bitta postni Markdown formatiga o'giradi.
 * @param {object} post - posts jadvalidagi qator
 * @param {string} lang - post tili (default "uz")
 */
export function postToMarkdown(post, lang = "uz") {
  const styleLabel = stripHtml(
    post.style === "professional" ? tLang(lang, "professional_label") : tLang(lang, "storytelling_label")
  );
  const statusLabel = stripHtml(
    post.is_published ? tLang(lang, "published_status") : tLang(lang, "not_published_status")
  );

  const lines = [
    `# 🎯 ${post.topic}`,
    "",
    `**${tLang(lang, "md_style")}:** ${styleLabel}`,
    `**${tLang(lang, "md_created")}:** ${post.created_at || "—"}`,
    `**${tLang(lang, "md_status")}:** ${statusLabel}`,
    "",
    `## 🪝 ${tLang(lang, "md_hook")}`,
    post.hook,
    "",
    `## 📝 ${tLang(lang, "md_content")}`,
    post.content,
    "",
    `## 👇 ${tLang(lang, "md_cta")}`,
    post.cta,
  ];

  if (post.hashtags) {
    lines.push("", `## 🏷️ ${tLang(lang, "md_tags")}`, post.hashtags);
  }

  lines.push("", "---", `_${tLang(lang, "md_footer")}_`);
  return lines.join("\n");
}

/** Bir nechta postni bitta Markdown faylga birlashtiradi. */
export function postsToMarkdown(posts, lang = "uz") {
  return posts.map((post) => postToMarkdown(post, post.lang || lang)).join("\n\n---\n\n");
}
