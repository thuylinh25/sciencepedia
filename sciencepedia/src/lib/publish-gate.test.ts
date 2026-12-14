import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { publishGateBlocks, type PublishGateInput } from "./publish-gate";

/**
 * Cổng xuất bản (P0-1): bài qua được gate phải đủ mọi điều kiện CHẶN của
 * scripts/check-publish.ts, và không đường nhập tự động nào tạo thẳng
 * PUBLISHED nữa.
 */

const GOOD: PublishGateInput = {
  slug: "bai-moi",
  content:
    "Nội dung. Xem [một](/articles/bai-mot), [hai](/vi/articles/bai-hai) " +
    "và [ba](/articles/bai-ba) để đọc thêm.\n\n## Kết luận\n\nTóm lại là vậy.",
  contentEn: null,
  coverImage: "https://pub-x.r2.dev/articles/bai-moi.webp",
  entityId: "entity-1",
  factCheck: "PASSED",
  reviewedById: "user-1",
  sources: [
    { title: "Nguồn A", tier: 1 },
    { title: "Nguồn B", tier: 2 },
    { title: "Nguồn C", tier: 2 },
  ],
  publishedSlugs: new Set(["bai-mot", "bai-hai", "bai-ba"]),
  inboundCount: 1,
};

test("bài đủ điều kiện qua cổng, không lý do chặn nào", () => {
  assert.deepEqual(publishGateBlocks(GOOD), []);
});

test("thiếu entity/reviewer/factCheck bị chặn từng mục", () => {
  const blocks = publishGateBlocks({
    ...GOOD,
    entityId: null,
    reviewedById: null,
    factCheck: "PENDING",
  });
  assert.equal(blocks.length, 3);
  assert.ok(blocks.some((b) => b.includes("entity")));
  assert.ok(blocks.some((b) => b.includes("biên tập viên duyệt")));
  assert.ok(blocks.some((b) => b.includes("factCheck")));
});

test("1 nguồn như feed-sync cũ không đủ: cần ≥3 nguồn bậc 1–2", () => {
  const blocks = publishGateBlocks({
    ...GOOD,
    sources: [{ title: "NASA feed", tier: 2 }],
  });
  assert.ok(blocks.some((b) => b.includes("1/3 nguồn bậc 1–2")));
});

test("nguồn bậc 3–4 không tính vào ngưỡng, nguồn bị rút chặn cứng", () => {
  const weak = publishGateBlocks({
    ...GOOD,
    sources: [
      { title: "A", tier: 1 },
      { title: "B", tier: 2 },
      { title: "C", tier: 4 },
    ],
  });
  assert.ok(weak.some((b) => b.includes("2/3 nguồn")));

  const retracted = publishGateBlocks({
    ...GOOD,
    sources: [
      ...GOOD.sources,
      { title: "Bài đã rút", tier: 1, retractedAt: new Date() },
    ],
  });
  assert.ok(retracted.some((b) => b.includes("đã bị rút")));
});

test("link nội bộ phải resolve tới bài đã publish, và phải có link vào", () => {
  const dangling = publishGateBlocks({
    ...GOOD,
    publishedSlugs: new Set(["bai-mot"]),
  });
  assert.ok(dangling.some((b) => b.includes("1/3 link nội bộ")));

  const orphan = publishGateBlocks({ ...GOOD, inboundCount: 0 });
  assert.ok(orphan.some((b) => b.includes("0 link vào")));
});

test("thiếu ảnh bìa bị chặn; client không biết kho thì chỉ đếm link viết trong bài", () => {
  assert.ok(
    publishGateBlocks({ ...GOOD, coverImage: null }).some((b) =>
      b.includes("ảnh bìa"),
    ),
  );
  // Form client: publishedSlugs/inboundCount = null — bài tốt vẫn qua phần
  // kiểm được tại chỗ, server kiểm nốt resolve + link vào.
  assert.deepEqual(
    publishGateBlocks({ ...GOOD, publishedSlugs: null, inboundCount: null }),
    [],
  );
  const fewLinks = publishGateBlocks({
    ...GOOD,
    content: "Chỉ [một](/articles/bai-mot) link.",
    publishedSlugs: null,
    inboundCount: null,
  });
  assert.ok(fewLinks.some((b) => b.includes("1/3 link nội bộ")));
});

/* Hồi quy bypass: hai module nhập tự động và route cron của chúng không
   được chứa đường ghi PUBLISHED. Quét mã nguồn vì hai module import
   `server-only` + Prisma nên không nạp được trong test đơn vị; bất biến
   cần giữ là "không tồn tại lệnh ghi status PUBLISHED", và quét chữ là
   cách kiểm trực tiếp bất biến đó. */
test("feed-sync/vaca-sync không còn đường tạo PUBLISHED", () => {
  for (const file of ["feed-sync.ts", "vaca-sync.ts"]) {
    const source = readFileSync(join(process.cwd(), "src", "lib", file), "utf8");
    assert.ok(
      !/status:\s*[^,\n]*"PUBLISHED"/.test(source),
      `${file} vẫn ghi status PUBLISHED`,
    );
    assert.ok(
      source.includes('status: "DRAFT"'),
      `${file} phải tạo DRAFT chờ thẩm định`,
    );
    assert.ok(
      !source.includes('"PUBLISHED" | "DRAFT"'),
      `${file} vẫn khai kiểu kết quả có PUBLISHED`,
    );
  }
});

test("server action bài viết cưỡng chế cổng khi chuyển sang PUBLISHED", () => {
  const source = readFileSync(
    join(process.cwd(), "src", "server", "actions", "articles.ts"),
    "utf8",
  );
  // Tạo mới, sửa chuyển trạng thái và bật nhanh đều phải gọi gateBlocks
  const calls = source.match(/await gateBlocks\(/g) ?? [];
  assert.ok(calls.length >= 3, `chỉ thấy ${calls.length} lượt gọi cổng`);
});
