import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

import { PIECE_COUNT, TOTAL_PART_COUNT } from "./anatomy";
import counts from "./system-counts.generated.json";

/**
 * Số mảnh trong copy Atlas phải là TỔNG mảnh chọn được thật, không phải
 * riêng phần gốc BodyParts3D.
 *
 * Tới 2026-12-15, giới thiệu/meta/thẻ trang chủ ghi "2.234 mảnh" (chỉ
 * BodyParts3D gốc) trong khi trình xem nạp 2.898 mảnh gồm phần bổ sung —
 * cùng trang hai con số như thể cùng một đại lượng. Linh chốt sửa cho
 * khớp tổng thật: mọi con số tiêu đề là TOTAL_PART_COUNT, con số gốc chỉ
 * còn xuất hiện ghi rõ "mảnh gốc / original pieces".
 *
 * Test suy tổng từ `system-counts.generated.json` — bảng đếm do
 * `scripts/anatomy-groups.ts` sinh từ đúng pipeline nạp của viewer
 * (`withSupplements(correctSystems(atlas)).parts`) — để copy, hằng số và
 * dữ liệu không trôi khỏi nhau: dựng lại dữ liệu mà quên sửa hằng số/chữ
 * là test đỏ.
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

type AtlasMessages = {
  humanAtlas: {
    meta: string;
    page: { intro: string };
    aboutSheet: { modelText: string };
  };
  explore: { cards: { humanAtlas: { metaA: string; metaB: string } } };
};

test("TOTAL_PART_COUNT khớp tổng mảnh của pipeline nạp (system-counts)", () => {
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  assert.equal(TOTAL_PART_COUNT, total);
  assert.ok(PIECE_COUNT < TOTAL_PART_COUNT);
});

test("copy Atlas: con số tiêu đề là tổng thật, mảnh gốc ghi rõ là gốc (VI + EN)", () => {
  const vi = JSON.parse(read("messages/vi.json")) as AtlasMessages;
  const en = JSON.parse(read("messages/en.json")) as AtlasMessages;

  for (const [messages, originalWord] of [
    [vi, "mảnh gốc"],
    [en, "original"],
  ] as const) {
    const { meta, page, aboutSheet } = messages.humanAtlas;
    // Không con số cứng nào trong chữ — mọi số đi qua tham số từ hằng số.
    for (const text of [meta, page.intro, aboutSheet.modelText]) {
      assert.ok(!/2[.,]234|2[.,]898/.test(text), text);
    }
    // Giới thiệu + ghi công: tổng trước, phần gốc ghi rõ là gốc.
    for (const text of [page.intro, aboutSheet.modelText]) {
      assert.ok(text.includes("{total, number}"), text);
      assert.ok(text.includes("{pieces, number}"), text);
      assert.ok(text.indexOf("{total") < text.indexOf("{pieces"), text);
      assert.ok(text.includes(originalWord), text);
    }
    // Meta viewer + thẻ trang chủ: chỉ tổng.
    assert.ok(meta.includes("{count}"), meta);
    assert.ok(
      messages.explore.cards.humanAtlas.metaA.includes("{pieces, number}"),
      messages.explore.cards.humanAtlas.metaA,
    );
  }
});

test("component truyền TOTAL_PART_COUNT cho mọi con số tiêu đề", () => {
  const viewer = read("src/components/human-atlas/human-atlas.tsx");
  assert.ok(viewer.includes('t("meta", { count: TOTAL_PART_COUNT'));
  assert.ok(viewer.includes('t("modelText", { total: TOTAL_PART_COUNT'));

  const page = read("src/app/[locale]/human-atlas/page.tsx");
  assert.ok(page.includes('t("page.intro", { total: TOTAL_PART_COUNT'));

  const explore = read("src/components/home/interactive-explore.tsx");
  assert.ok(explore.includes("pieces: TOTAL_PART_COUNT"));
  assert.ok(!explore.includes("PIECE_COUNT"));
  // Chip số hệ trên thẻ trang chủ cũng là số hệ duyệt được, không phải
  // SYSTEM_IDS (15, gồm hệ cảm giác đã gỡ khỏi bề mặt).
  assert.ok(explore.includes("systems: SYSTEM_ORDER.length"));
});
