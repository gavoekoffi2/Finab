import { createHash } from "node:crypto";

const buckets = new Map<string, { startedAt: number; count: number }>();
const WINDOW_MS = 15 * 60 * 1000;

function keyFor(kind: string, value: string) {
  return `${kind}:${createHash("sha256").update(value).digest("hex")}`;
}

function take(key: string, limit: number, now: number) {
  const current = buckets.get(key);
  if (!current || now - current.startedAt >= WINDOW_MS) {
    buckets.set(key, { startedAt: now, count: 1 });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

export function allowPasswordResetRequest(input: { ip: string; email: string; now?: number }) {
  const now = input.now ?? Date.now();
  if (buckets.size > 5000) {
    for (const [key, bucket] of buckets) if (now - bucket.startedAt >= WINDOW_MS) buckets.delete(key);
  }
  const allowedByIp = take(keyFor("ip", input.ip || "unknown"), 8, now);
  const allowedByEmail = take(keyFor("email", input.email.toLowerCase().trim()), 3, now);
  return allowedByIp && allowedByEmail;
}
