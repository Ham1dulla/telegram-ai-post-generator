/**
 * In-memory holat boshqaruvi — foydalanuvchidan kutilayotgan keyingi matn
 * (masalan: maxsus vaqt, maxsus auditoriya). Har bir holatda muddat bor.
 */

const PENDING_TTL_MS = 5 * 60 * 1000; // 5 daqiqa

const pendingActions = new Map(); // userId -> { type, postId?, expiresAt }

export function setPendingAction(userId, action) {
  pendingActions.set(userId, { ...action, expiresAt: Date.now() + PENDING_TTL_MS });
}

export function getPendingAction(userId) {
  const action = pendingActions.get(userId);
  if (!action) return null;
  if (action.expiresAt < Date.now()) {
    pendingActions.delete(userId);
    return null;
  }
  return action;
}

export function clearPendingAction(userId) {
  pendingActions.delete(userId);
}
