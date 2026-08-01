import cron from "node-cron";
import { postsRepo } from "../db/repositories.js";
import { logger } from "../utils/logger.js";

/**
 * Rejalashtirilgan postlarni har daqiqada tekshiradi.
 * Muddati yetganlarni "nashr etilgan" deb belgilaydi.
 */
export function startScheduler() {
  cron.schedule("* * * * *", () => {
    try {
      const now = new Date().toISOString();
      const due = postsRepo.getDueScheduled(now);
      if (due.length === 0) return;

      for (const post of due) {
        postsRepo.markScheduledPublished(post.id);
        logger.success(`Rejalashtirilgan post nashr etildi (ID: ${post.id}, uslub: ${post.style})`);
      }
      logger.info(`${due.length} ta rejalashtirilgan post nashr etildi`);
    } catch (error) {
      logger.error("Scheduler xatosi:", error);
    }
  });

  logger.info("⏰ Scheduler ishga tushdi (har daqiqada tekshiradi)");
}
