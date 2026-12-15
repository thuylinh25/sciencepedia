import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Kiểm tra bí mật cron/revalidate (`Authorization: Bearer $CRON_SECRET`).
 *
 * Trước đây ba route (`/api/cron/sky-reminders`, `/api/cron/sync-sources`,
 * `/api/revalidate`) tự so sánh bằng `!==` — so sánh chuỗi thường dừng ở ký
 * tự khác đầu tiên, nên thời gian phản hồi rò rỉ độ dài tiền tố đúng. Kiểm
 * toán kiến trúc 2026-12-14 (P2-5) yêu cầu `timingSafeEqual`.
 *
 * Băm SHA-256 cả hai phía trước khi so: `timingSafeEqual` đòi hai buffer
 * cùng độ dài, và băm làm độ dài đầu vào không còn lộ qua nhánh rẽ sớm.
 * Kết quả ba trạng thái để route giữ nguyên mã lỗi cũ: chưa đặt bí mật →
 * 503 (tự khoá), sai bí mật → 401.
 */
export type CronSecretCheck = "ok" | "missing-secret" | "unauthorized";

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function checkCronSecret(
  authorizationHeader: string | null,
  secret: string | undefined,
): CronSecretCheck {
  if (!secret) return "missing-secret";
  if (!authorizationHeader) return "unauthorized";
  const expected = digest(`Bearer ${secret}`);
  const actual = digest(authorizationHeader);
  return timingSafeEqual(expected, actual) ? "ok" : "unauthorized";
}
