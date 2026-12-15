import { test } from "node:test";
import assert from "node:assert/strict";

import { fetchSitemapDataOrThrow } from "./sitemap-fetch";

/**
 * Batch 0 (delta audit A1): sitemap không được lặng lẽ co 592 → 136 URL
 * khi CSDL hỏng; phải ném lỗi để ISR giữ bản đầy đủ / build hỏng ồn ào.
 */

test("dữ liệu đọc được thì trả nguyên", async () => {
  const data = await fetchSitemapDataOrThrow("bài viết", async () => [1, 2]);
  assert.deepEqual(data, [1, 2]);
});

test("CSDL hỏng thì ném lỗi có ngữ cảnh, giữ cause gốc", async () => {
  const cause = new Error("DATABASE_URL missing");
  await assert.rejects(
    fetchSitemapDataOrThrow("bài viết", async () => {
      throw cause;
    }),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.match(error.message, /\[sitemap\].*bài viết/);
      assert.match(error.message, /DATABASE_URL missing/);
      assert.equal((error as Error & { cause?: unknown }).cause, cause);
      return true;
    },
  );
});
