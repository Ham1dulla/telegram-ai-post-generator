import Database from "better-sqlite3";
import { config } from "../config/env.js";
import { logger } from "../utils/logger.js";

/**
 * SQLite ulanishini ochadi, jadvallar, migratsiyalar va indekslarni yaratadi.
 * Eski bazalar bilan moslikni ta'minlaydi (mavjud jadvallarga ustun qo'shadi).
 */
function initDatabase() {
  let connection;
  try {
    connection = new Database(config.databasePath);
    connection.pragma("journal_mode = WAL");
    connection.pragma("synchronous = NORMAL");
  } catch (err) {
    logger.error(`Ma'lumotlar bazasini ochishda xatolik: ${config.databasePath}`, err);
    logger.error("📂 Papka mavjudligini tekshiring yoki DATABASE_PATH ni sozlang.");
    process.exit(1);
  }

  createSchema(connection);
  runMigrations(connection);
  createIndexes(connection);
  logger.success(`Ma'lumotlar bazasi tayyor: ${config.databasePath}`);
  return connection;
}

function createSchema(connection) {
  connection.exec(`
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
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id INTEGER PRIMARY KEY,
      lang TEXT DEFAULT 'uz',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      user_id INTEGER PRIMARY KEY,
      first_name TEXT,
      username TEXT,
      is_banned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      last_seen_at TEXT DEFAULT (datetime('now'))
    );
  `);
}

function ensureColumn(connection, table, column, ddl) {
  const columns = connection.prepare(`PRAGMA table_info(${table})`).all();
  if (columns.some((c) => c.name === column)) return;
  connection.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
  logger.info(`Migratsiya: ${table}.${column} ustuni qo'shildi`);
}

function runMigrations(connection) {
  ensureColumn(connection, "posts", "favorite", "favorite INTEGER NOT NULL DEFAULT 0");
  ensureColumn(connection, "posts", "hashtags", "hashtags TEXT");
  ensureColumn(connection, "user_settings", "post_length", "post_length TEXT NOT NULL DEFAULT 'medium'");
  ensureColumn(connection, "user_settings", "tone", "tone TEXT NOT NULL DEFAULT 'standard'");
  ensureColumn(connection, "user_settings", "audience", "audience TEXT");

  // Mavjud foydalanuvchilarni yangi users jadvaliga to'ldiradi (ma'lumot yo'qolmaydi).
  connection.exec(`
    INSERT OR IGNORE INTO users (user_id)
      SELECT user_id FROM posts
      UNION
      SELECT user_id FROM user_settings;
  `);
}

function createIndexes(connection) {
  connection.exec(`
    CREATE INDEX IF NOT EXISTS idx_posts_user_created ON posts(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_posts_scheduled ON posts(scheduled_for) WHERE scheduled_for IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_posts_user_fav ON posts(user_id, favorite);
    CREATE INDEX IF NOT EXISTS idx_users_created ON users(created_at);
    CREATE INDEX IF NOT EXISTS idx_users_banned ON users(is_banned);
  `);
}

export const db = initDatabase();
