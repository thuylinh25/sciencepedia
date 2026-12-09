import { test } from "node:test";
import assert from "node:assert/strict";

import { CARDS, WORLD_ORDER } from "./explore-cards";
import { SITE_TOOLS } from "./site-tools";

/**
 * Kiểm toán UX di động 2026-12-09 (C-2/H-6): Phòng thí nghiệm phản ứng
 * lên sóng (PR #327) có mặt ở menu Công cụ và trang /models nhưng thiếu
 * trên lưới trang chủ, vì `CARDS` là danh sách chép tay đứng ngoài
 * registry `SITE_TOOLS` và không có gì bắt nó phải khớp. Hai test dưới
 * đây khoá lưới trang chủ vào registry: từ nay thêm công cụ vào
 * `SITE_TOOLS` mà quên thẻ trang chủ (hay thêm thẻ trỏ tới route không
 * phải công cụ) là test đỏ, không còn lệch lặng lẽ được nữa.
 */
test("tập href của thẻ thật trên trang chủ bằng đúng tập href của SITE_TOOLS", () => {
  const cardHrefs = CARDS.filter((card) => !card.soon).map((card) => card.href);
  assert.ok(
    cardHrefs.every((href) => href !== undefined),
    "thẻ thật (không `soon`) nào cũng phải có href",
  );
  assert.equal(
    new Set(cardHrefs).size,
    cardHrefs.length,
    "href thẻ trang chủ trùng nhau",
  );
  assert.deepEqual(
    new Set(cardHrefs),
    new Set(SITE_TOOLS.map((tool) => tool.href)),
  );
});

test("mọi thẻ xuất hiện đúng một lần trong WORLD_ORDER và ngược lại", () => {
  const orderedIds = Object.values(WORLD_ORDER).flat();
  assert.equal(
    new Set(orderedIds).size,
    orderedIds.length,
    "id thẻ lặp trong WORLD_ORDER",
  );
  const cardIds = new Set(CARDS.map((card) => card.id));
  for (const id of orderedIds) {
    assert.ok(cardIds.has(id), `${id} có trong WORLD_ORDER nhưng không có thẻ`);
  }
  assert.deepEqual(new Set(orderedIds), cardIds);
});
