import OpenAI from "openai";
import { config } from "../config/env.js";
import { GROQ_BASE_URL, PRIMARY_MODEL, FALLBACK_MODEL } from "../config/models.js";
import { isRetryableGroqError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

const openai = new OpenAI({
  baseURL: GROQ_BASE_URL,
  apiKey: config.groqApiKey,
  timeout: 60_000,
  maxRetries: 0, // qayta urinishni o'zimiz boshqaramiz
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Bitta modelga so'rov yuboradi; o'tkinchi xatolarda (429/5xx/tarmoq)
 * jitterli eksponensial backoff bilan qayta urinadi.
 */
async function callModel(model, { system, user, temperature, maxTokens }) {
  const MAX_ATTEMPTS = 2;
  let lastError;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await openai.chat.completions.create({
        model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        temperature,
        max_tokens: maxTokens,
        response_format: { type: "json_object" },
      });

      const text = response.choices?.[0]?.message?.content;
      if (!text || !text.trim()) {
        throw new Error("AI bo'sh javob qaytardi");
      }
      return text;
    } catch (error) {
      lastError = error;
      if (isRetryableGroqError(error) && attempt < MAX_ATTEMPTS) {
        const delay = 800 * 2 ** (attempt - 1) + Math.random() * 400;
        logger.warn(
          `${model} uchun qayta urinish ${attempt}/${MAX_ATTEMPTS} (${Math.round(delay)}ms): ${error.message}`
        );
        await sleep(delay);
        continue;
      }
      throw error;
    }
  }

  throw lastError;
}

/**
 * Asosiy modelga so'rov yuboradi; muvaffaqiyatsiz bo'lsa zaxira modelga o'tadi.
 * @returns {Promise<{text: string, model: string, usedFallback: boolean}>}
 */
export async function callAI({
  system,
  user,
  temperature = 0.8,
  maxTokens = 2000,
  allowFallback = true,
}) {
  const models = allowFallback ? [PRIMARY_MODEL, FALLBACK_MODEL] : [PRIMARY_MODEL];
  let lastError = null;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      const text = await callModel(model, { system, user, temperature, maxTokens });
      logger.success(`${model} dan javob olindi${i > 0 ? " (zaxira model)" : ""}`);
      return { text, model, usedFallback: i > 0 };
    } catch (error) {
      lastError = error;
      logger.warn(`${model} muvaffaqiyatsiz: ${error.message}`);
    }
  }

  throw new Error(`Ikkala AI modeli ham ishlamayapti: ${lastError?.message}`);
}
