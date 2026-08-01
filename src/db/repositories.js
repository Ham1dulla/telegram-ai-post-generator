import { db } from "./database.js";

// ─── Posts ────────────────────────────────────────────────────────────────────

const insertPost = db.prepare(`
  INSERT INTO posts (user_id, topic, style, hook, content, cta, lang)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);

const getPostById = db.prepare(`
  SELECT * FROM posts WHERE user_id = ? AND id = ?
`);

const getPostsPage = db.prepare(`
  SELECT * FROM posts WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?
`);

const getFavoritesPage = db.prepare(`
  SELECT * FROM posts WHERE user_id = ? AND favorite = 1
  ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?
`);

const getAllPosts = db.prepare(`
  SELECT * FROM posts WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?
`);

const countPosts = db.prepare(`SELECT COUNT(*) AS count FROM posts WHERE user_id = ?`);
const countFavorites = db.prepare(
  `SELECT COUNT(*) AS count FROM posts WHERE user_id = ? AND favorite = 1`
);

const updatePublished = db.prepare(`
  UPDATE posts SET is_published = 1 WHERE user_id = ? AND id = ?
`);

const updateScheduled = db.prepare(`
  UPDATE posts SET scheduled_for = ? WHERE user_id = ? AND id = ?
`);

const updateFavorite = db.prepare(`
  UPDATE posts SET favorite = ? WHERE user_id = ? AND id = ?
`);

const updateHashtags = db.prepare(`
  UPDATE posts SET hashtags = ? WHERE user_id = ? AND id = ?
`);

const deletePost = db.prepare(`DELETE FROM posts WHERE user_id = ? AND id = ?`);
const deleteAllPosts = db.prepare(`DELETE FROM posts WHERE user_id = ?`);

const getDueScheduled = db.prepare(`
  SELECT * FROM posts
  WHERE scheduled_for IS NOT NULL AND scheduled_for <= ? AND is_published = 0
  ORDER BY scheduled_for ASC
`);

const markScheduledPublished = db.prepare(`
  UPDATE posts SET is_published = 1, scheduled_for = NULL WHERE id = ?
`);

export const postsRepo = {
  insert({ userId, topic, style, hook, content, cta, lang }) {
    const info = insertPost.run(userId, topic, style, hook, content, cta, lang);
    return Number(info.lastInsertRowid);
  },
  getById(userId, id) {
    return getPostById.get(userId, id);
  },
  getPage(userId, limit, offset) {
    return getPostsPage.all(userId, limit, offset);
  },
  getFavoritesPage(userId, limit, offset) {
    return getFavoritesPage.all(userId, limit, offset);
  },
  getAll(userId, limit = 300) {
    return getAllPosts.all(userId, limit);
  },
  count(userId) {
    return countPosts.get(userId)?.count || 0;
  },
  countFavorites(userId) {
    return countFavorites.get(userId)?.count || 0;
  },
  setPublished(userId, id) {
    return updatePublished.run(userId, id).changes > 0;
  },
  setScheduled(userId, id, whenISO) {
    return updateScheduled.run(whenISO, userId, id).changes > 0;
  },
  /** Favorit holatini almashtiradi. @returns {boolean | null} yangi holat yoki post topilmasa null */
  toggleFavorite(userId, id) {
    const post = getPostById.get(userId, id);
    if (!post) return null;
    const next = post.favorite ? 0 : 1;
    updateFavorite.run(next, userId, id);
    return next === 1;
  },
  setHashtags(userId, id, hashtagsText) {
    return updateHashtags.run(hashtagsText, userId, id).changes > 0;
  },
  deleteOne(userId, id) {
    return deletePost.run(userId, id).changes > 0;
  },
  deleteAll(userId) {
    return deleteAllPosts.run(userId).changes;
  },
  getDueScheduled(nowISO) {
    return getDueScheduled.all(nowISO);
  },
  markScheduledPublished(id) {
    return markScheduledPublished.run(id).changes > 0;
  },
};

// ─── User settings ────────────────────────────────────────────────────────────

const insertIgnoreUser = db.prepare(`
  INSERT OR IGNORE INTO user_settings (user_id) VALUES (?)
`);

const getSettings = db.prepare(`SELECT * FROM user_settings WHERE user_id = ?`);

const upsertSettings = db.prepare(`
  INSERT INTO user_settings (user_id, lang, post_length, tone, audience)
  VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(user_id) DO UPDATE SET
    lang = excluded.lang,
    post_length = excluded.post_length,
    tone = excluded.tone,
    audience = excluded.audience
`);

const updateLang = db.prepare(`UPDATE user_settings SET lang = ? WHERE user_id = ?`);
const updateLength = db.prepare(`UPDATE user_settings SET post_length = ? WHERE user_id = ?`);
const updateTone = db.prepare(`UPDATE user_settings SET tone = ? WHERE user_id = ?`);
const updateAudience = db.prepare(`UPDATE user_settings SET audience = ? WHERE user_id = ?`);

export const settingsRepo = {
  get(userId) {
    return getSettings.get(userId);
  },
  upsert(userId, { lang, post_length, tone, audience }) {
    return upsertSettings.run(
      userId,
      lang ?? "uz",
      post_length ?? "medium",
      tone ?? "standard",
      audience ?? null
    );
  },
  setLang(userId, lang) {
    insertIgnoreUser.run(userId);
    return updateLang.run(lang, userId);
  },
  setLength(userId, value) {
    insertIgnoreUser.run(userId);
    return updateLength.run(value, userId);
  },
  setTone(userId, value) {
    insertIgnoreUser.run(userId);
    return updateTone.run(value, userId);
  },
  setAudience(userId, value) {
    insertIgnoreUser.run(userId);
    return updateAudience.run(value, userId);
  },
};

// ─── Users (admin panеli: statistika, ban, broadcast) ────────────────────────

const registerUser = db.prepare(`
  INSERT INTO users (user_id, first_name, username)
  VALUES (?, ?, ?)
  ON CONFLICT(user_id) DO UPDATE SET
    first_name = COALESCE(excluded.first_name, users.first_name),
    username = COALESCE(excluded.username, users.username),
    last_seen_at = datetime('now')
`);

const getUserById = db.prepare(`SELECT * FROM users WHERE user_id = ?`);
const getUserBanned = db.prepare(`SELECT is_banned FROM users WHERE user_id = ?`);
const setUserBanned = db.prepare(`UPDATE users SET is_banned = ? WHERE user_id = ?`);

const countAllUsers = db.prepare(`SELECT COUNT(*) AS count FROM users`);
const countBannedUsers = db.prepare(`SELECT COUNT(*) AS count FROM users WHERE is_banned = 1`);
const countUsersSince = db.prepare(`SELECT COUNT(*) AS count FROM users WHERE created_at >= ?`);
const getAllUserIds = db.prepare(`SELECT user_id FROM users ORDER BY user_id`);

// Umumiy statistika (admin paneli)
const countAllPosts = db.prepare(`SELECT COUNT(*) AS count FROM posts`);
const countPostsSince = db.prepare(`SELECT COUNT(*) AS count FROM posts WHERE created_at >= ?`);
const countPublishedPosts = db.prepare(`SELECT COUNT(*) AS count FROM posts WHERE is_published = 1`);
const countScheduledPosts = db.prepare(
  `SELECT COUNT(*) AS count FROM posts WHERE scheduled_for IS NOT NULL AND is_published = 0`
);

export const usersRepo = {
  /** Foydalanuvchini ro'yxatga oladi va oxirgi faolligini yangilaydi. */
  register(userId, { firstName, username } = {}) {
    if (!Number.isInteger(userId) || userId <= 0) return;
    registerUser.run(
      userId,
      firstName ? String(firstName).slice(0, 64) : null,
      username ? String(username).slice(0, 64) : null
    );
  },
  get(userId) {
    return getUserById.get(userId);
  },
  isBanned(userId) {
    const row = getUserBanned.get(userId);
    return Boolean(row?.is_banned);
  },
  ban(userId) {
    return setUserBanned.run(1, userId).changes > 0;
  },
  unban(userId) {
    return setUserBanned.run(0, userId).changes > 0;
  },
  countAll() {
    return countAllUsers.get()?.count || 0;
  },
  countBanned() {
    return countBannedUsers.get()?.count || 0;
  },
  /** Berilgan vaqtdan (ISO) keyin ro'yxatdan o'tganlar soni. */
  countSince(isoDate) {
    return countUsersSince.get(isoDate)?.count || 0;
  },
  getAllIds() {
    return getAllUserIds.all().map((row) => row.user_id);
  },
  countPosts() {
    return countAllPosts.get()?.count || 0;
  },
  countPostsSince(isoDate) {
    return countPostsSince.get(isoDate)?.count || 0;
  },
  countPublishedPosts() {
    return countPublishedPosts.get()?.count || 0;
  },
  countScheduledPosts() {
    return countScheduledPosts.get()?.count || 0;
  },
};
