import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  CUSTOM_TEXT_SIZES,
  cn,
  formatDate,
  plainSummary,
  stripInlineMarkdown,
} from "./utils";

test("cn biết mọi cỡ chữ --text-* khai trong globals.css", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const tokens = [...css.matchAll(/^\s*--text-([a-z]+(?:-[a-z]+)*):/gm)].map(
    (match) => match[1],
  );
  assert.ok(tokens.length > 0, "không đọc được token cỡ chữ nào");
  assert.deepEqual([...CUSTOM_TEXT_SIZES].sort(), tokens.sort());
});

test("cn giữ cỡ chữ riêng khi đứng cạnh màu chữ", () => {
  for (const size of CUSTOM_TEXT_SIZES) {
    assert.equal(
      cn(`text-${size}`, "text-foreground"),
      `text-${size} text-foreground`,
    );
    // Hai cỡ chữ thì cỡ sau thắng, như mọi class cùng nhóm.
    assert.equal(cn("text-sm", `text-${size}`), `text-${size}`);
  }
});

test("plainSummary gỡ Markdown nội dòng trong tóm tắt (ca thật trong CSDL)", () => {
  // Nguyên văn từ bài "Điểm kỳ dị của hố đen".
  assert.equal(
    plainSummary("tồn tại một vùng gọi là **điểm kỳ dị** (*singularity*)."),
    "tồn tại một vùng gọi là điểm kỳ dị (singularity).",
  );
  // Bài GABA + chế độ khẩn cấp: đậm bao cả dấu nháy, nghiêng có gạch nối.
  assert.equal(
    plainSummary('ví như **"bộ phanh" của hệ thần kinh**.'),
    'ví như "bộ phanh" của hệ thần kinh.',
  );
  assert.equal(
    plainSummary('phản ứng "chiến đấu hoặc bỏ chạy" (*fight-or-flight*)'),
    'phản ứng "chiến đấu hoặc bỏ chạy" (fight-or-flight)',
  );
});

test("plainSummary gỡ link và thuật ngữ, giữ nhãn người đọc thấy", () => {
  assert.equal(plainSummary("xem [thuyết tương đối](/a/td)."), "xem thuyết tương đối.");
  assert.equal(plainSummary("một [[điểm kỳ dị|điểm kỳ dị]] khác"), "một điểm kỳ dị khác");
  assert.equal(plainSummary("một [[hố đen]] thật"), "một hố đen thật");
  assert.equal(plainSummary("mã `E = mc^2` nổi tiếng"), "mã E = mc^2 nổi tiếng");
});

test("stripInlineMarkdown không đụng chữ thường và dấu sao lẻ", () => {
  assert.equal(stripInlineMarkdown("khối lượng Mặt Trời là 2 × 10^30 kg"), "khối lượng Mặt Trời là 2 × 10^30 kg");
  // Dấu sao lẻ (không thành cặp) giữ nguyên, không nuốt phần sau.
  assert.equal(stripInlineMarkdown("5 * 3 = 15"), "5 * 3 = 15");
  // Thẻ <mark> của ts_headline phải sống sót để snippet còn tô sáng.
  assert.equal(
    stripInlineMarkdown("gọi là **<mark>điểm</mark> kỳ dị**"),
    "gọi là <mark>điểm</mark> kỳ dị",
  );
});

/**
 * Máy dựng chạy UTC, máy lập trình chạy giờ Việt Nam: không ghim múi giờ thì
 * lỗi chỉ hiện trên bản live. Test ép TZ để hai nơi cho cùng kết quả.
 */
for (const zone of ["UTC", "Asia/Ho_Chi_Minh", "America/New_York"]) {
  test(`formatDate theo ngày Việt Nam khi máy chạy ${zone}`, () => {
    const previous = process.env.TZ;
    process.env.TZ = zone;
    try {
      // 18:42 UTC ngày 29 là 01:42 ngày 30 ở Việt Nam.
      assert.match(formatDate("2026-08-29T18:42:28Z", "vi"), /^30\D/);
      assert.equal(formatDate("2026-08-29T18:42:28Z", "en"), "Aug 30, 2026");
      // Hai phía của nửa đêm Việt Nam (17:00 UTC).
      assert.equal(formatDate("2026-08-29T16:59:59Z", "en"), "Aug 29, 2026");
      assert.equal(formatDate("2026-08-29T17:00:00Z", "en"), "Aug 30, 2026");
    } finally {
      if (previous === undefined) delete process.env.TZ;
      else process.env.TZ = previous;
    }
  });
}
