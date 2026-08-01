// AI model sozlamalari (Groq)
export const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
export const PRIMARY_MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
export const FALLBACK_MODEL = process.env.GROQ_FALLBACK_MODEL || "llama-3.1-8b-instant";
