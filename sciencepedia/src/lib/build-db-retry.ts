/**
 * Thử lại truy vấn bị đứt kết nối, CHỈ dùng lúc `next build`.
 *
 * Build Cloudflare của PR #568 (2026-12-28) hỏng vì đường mạng tới CSDL nghẽn
 * chừng nửa phút: `/sitemap.xml` hỏng hai lượt liền và kéo cả bản triển khai
 * theo. `staticGenerationRetryCount` của Next gọi lại gần như tức thì nên cả
 * hai lượt rơi vào đúng quãng nghẽn; ở đây các lượt giãn dần để vượt qua nó.
 *
 * Chỉ thử lại lỗi KẾT NỐI. Lỗi truy vấn thật (sai cột, sai cú pháp) ném ngay.
 * Không dùng lúc chạy: ở đó hỏng nhanh để ISR giữ bản cũ, và lệnh ghi bị đứt
 * giữa chừng mà gọi lại có thể ghi hai lần.
 */
export const BUILD_RETRY_DELAYS_MS = [1_000, 3_000, 8_000, 15_000];

const CONNECTION_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "P1001",
  "P1002",
  "P1008",
  "P1017",
  "P2024",
]);

/* Truy vấn thô bọc lỗi đứt kết nối thành P2010, và `pg.Pool` ném hết giờ chờ
   không kèm mã nào: hai trường hợp ấy chỉ nhận ra được qua thông điệp. */
const CONNECTION_MESSAGE =
  /Server has closed the connection|Connection terminated|timeout exceeded when trying to connect/i;

export function isConnectionError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const { code } = error as { code?: unknown };
  return (
    (typeof code === "string" && CONNECTION_CODES.has(code)) ||
    CONNECTION_MESSAGE.test(error.message)
  );
}

export async function retryOnConnectionError<T>(
  run: () => Promise<T>,
  delays: readonly number[] = BUILD_RETRY_DELAYS_MS,
): Promise<T> {
  for (const delay of delays) {
    try {
      return await run();
    } catch (error) {
      if (!isConnectionError(error)) throw error;
      console.warn(`[build] đứt kết nối CSDL, thử lại sau ${delay} ms`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  return run();
}
