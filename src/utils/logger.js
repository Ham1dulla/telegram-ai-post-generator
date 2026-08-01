const COLORS = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  gray: "\x1b[90m",
};

function timestamp() {
  return new Date().toISOString();
}

function format(level, color, icon, message, details) {
  const head = `${COLORS.gray}${timestamp()}${COLORS.reset} ${color}${icon} [${level}]${COLORS.reset} ${message}`;
  if (details === undefined) return head;

  let detailStr;
  if (details instanceof Error) {
    detailStr = details.stack || details.message;
  } else if (typeof details === "object") {
    try {
      detailStr = JSON.stringify(details);
    } catch {
      detailStr = String(details);
    }
  } else {
    detailStr = String(details);
  }
  return `${head}\n${COLORS.gray}${detailStr}${COLORS.reset}`;
}

export const logger = {
  error: (message, details) => console.error(format("ERROR", COLORS.red, "❌", message, details)),
  warn: (message, details) => console.warn(format("WARN", COLORS.yellow, "⚠️", message, details)),
  info: (message) => console.log(format("INFO", COLORS.cyan, "📡", message)),
  success: (message) => console.log(format("SUCCESS", COLORS.green, "✅", message)),
  debug: (message) => {
    if (process.env.DEBUG) console.log(format("DEBUG", COLORS.gray, "🐞", message));
  },
};
