/**
 * Rate limit đếm trong RAM tiến trình — tách khỏi `rate-limit.ts` để test
 * được mà không kéo theo Prisma client (kiểm toán 2026-12-14, P2-6).
 * `rate-limit.ts` re-export nguyên API cũ; backend Postgres dùng chung
 * giữa các instance nằm ở đó. Lý do cần hai backend: xem đầu file đó.
 */

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  retryAfterMs: number;
};

export type RateLimitOptions = {
  limit?: number;
  windowMs?: number;
};

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_KEYS = 10_000;

/**
 * Đếm trong bộ nhớ tiến trình. Chỉ chính xác khi chạy một instance duy nhất.
 * Dùng cho endpoint lưu lượng cao mà rủi ro lạm dụng thấp.
 */
export function rateLimit(
  key: string,
  { limit = 20, windowMs = 60_000 }: RateLimitOptions = {},
): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    // Dọn rác thô: khi map phình quá lớn thì xoá các khoá đã hết hạn
    if (buckets.size > MAX_KEYS) {
      for (const [existingKey, existing] of buckets) {
        if (existing.resetAt <= now) buckets.delete(existingKey);
      }
    }

    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterMs: 0 };
  }

  if (bucket.count >= limit) {
    return { ok: false, remaining: 0, retryAfterMs: bucket.resetAt - now };
  }

  bucket.count += 1;
  return { ok: true, remaining: limit - bucket.count, retryAfterMs: 0 };
}
