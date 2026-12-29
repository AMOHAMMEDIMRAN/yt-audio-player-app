import { AppError } from "./appError";

/** Counts attempts per key and refuses once there are too many in the window. */
export function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  const current = (key: string) => {
    const now = Date.now();
    const entry = hits.get(key);
    if (entry && entry.resetAt > now) return entry;
    if (hits.size > 10_000) hits.clear();
    const fresh = { count: 0, resetAt: now + windowMs };
    hits.set(key, fresh);
    return fresh;
  };
  return {
    check(key: string) {
      if (current(key).count >= max) throw new AppError("Too many attempts. Try again later.", 429);
    },
    add(key: string) {
      current(key).count++;
    },
  };
}
