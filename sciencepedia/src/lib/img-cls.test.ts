import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * PERF-06 (kiểm toán UX 2026-12-15): chống CLS cho `<img>` thô.
 * Đo production 2026-12-15: trang chủ 34 thẻ img, 0 thẻ có width —
 * an toàn nhờ khung cha khoá tỉ lệ + ảnh phủ tuyệt đối
 * (AssetImage/CoverImage), nhưng quy ước ấy không được cưỡng chế:
 * một img thô mới trong thân bài không khung sẽ đẩy chữ khi tải
 * xong. Test này quét mọi `<img>` trong src và bắt mỗi thẻ thuộc
 * một trong ba mẫu an toàn:
 *
 * 1. Có cả `width` và `height` (kích thước nội tại thật, trình
 *    duyệt suy tỉ lệ khung trước khi tải).
 * 2. Phủ kín khung cha đã khoá: lớp `absolute` + `inset-0` trong
 *    chính thẻ (AssetImage/CoverImage/learn-sky — cha relative có
 *    chiều cao/tỉ lệ xác định, ảnh không đổi bố cục khi tải).
 * 3. Ngoại lệ khai tường minh dưới đây, kèm cơ chế giữ chỗ riêng.
 */

const srcDir = path.join(process.cwd(), "src");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return entry.name.endsWith(".tsx") ? [full] : [];
  });
}

/**
 * Ngoại lệ: ảnh Markdown trong thân bài không biết kích thước trước
 * nên không khai được width/height thật; thay vào đó khung chờ
 * `min-h-48 sm:min-h-64` giữ chỗ (xem article-content.tsx). Test
 * kiểm cả khung chờ còn đó — gỡ khung chờ là ngoại lệ hết hiệu lực.
 */
const RESERVE_EXCEPTIONS: Record<string, string> = {
  "src/components/article/article-content.tsx": "min-h-48",
};

test("mọi <img> thô có width/height, khung phủ khoá, hoặc ngoại lệ giữ chỗ (PERF-06)", () => {
  let scanned = 0;
  for (const file of sourceFiles(srcDir)) {
    const rel = path.relative(process.cwd(), file);
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(/<img\s[\s\S]*?\/>/g)) {
      scanned += 1;
      const tag = match[0];
      const hasDimensions = /\bwidth=/.test(tag) && /\bheight=/.test(tag);
      const fillsLockedFrame =
        /\babsolute\b/.test(tag) && /\binset-0\b/.test(tag);
      const reserve = RESERVE_EXCEPTIONS[rel];
      const hasReserve = reserve !== undefined && text.includes(reserve);
      assert.ok(
        hasDimensions || fillsLockedFrame || hasReserve,
        `${rel}: <img> không width/height, không phủ khung khoá (absolute inset-0), ` +
          `không ngoại lệ giữ chỗ — nguy cơ CLS (PERF-06): ${tag.slice(0, 120)}…`,
      );
    }
  }
  assert.ok(scanned >= 8, `chỉ quét thấy ${scanned} thẻ img — quét hỏng?`);
});
