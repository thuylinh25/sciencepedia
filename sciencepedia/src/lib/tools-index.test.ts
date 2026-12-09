import { test } from "node:test";
import assert from "node:assert/strict";

import { SITE_TOOLS } from "./site-tools";
import { TOOL_GROUPS, TOOL_WORLD_ORDER } from "./tools-index";

/**
 * Kiểm toán UX di động 2026-12-09 (C-2, Medium #1): trang `/tools` là
 * danh sách công cụ thứ ba của site, và hai danh sách trước nó đều từng
 * lệch khỏi registry `SITE_TOOLS` lặng lẽ (Phòng phản ứng thiếu trên
 * trang chủ — xem `explore-cards.test.ts`). Các test dưới đây khoá
 * trang `/tools` vào registry theo đúng cách lưới trang chủ đã được
 * khoá: thêm công cụ mới vào `SITE_TOOLS` mà quên khai thế giới của nó
 * trong `CARDS` (nơi duy nhất giữ ánh xạ href → thế giới) thì test đỏ
 * ngay tại đây, thay vì trang mục lục thiếu một công cụ mà không ai biết.
 */
test("mọi công cụ trong SITE_TOOLS xuất hiện đúng một lần trong các nhóm của /tools", () => {
  const groupedHrefs = TOOL_GROUPS.flatMap((group) =>
    group.tools.map((tool) => tool.href),
  );
  assert.equal(
    new Set(groupedHrefs).size,
    groupedHrefs.length,
    "một công cụ xuất hiện ở hai nhóm (hai thế giới) khác nhau",
  );
  assert.deepEqual(
    new Set(groupedHrefs),
    new Set(SITE_TOOLS.map((tool) => tool.href)),
    "công cụ trong SITE_TOOLS thiếu thế giới trong CARDS nên vắng mặt ở /tools",
  );
});

test("thứ tự nhóm đúng mockup đã duyệt và không nhóm nào rỗng", () => {
  assert.deepEqual(
    TOOL_GROUPS.map((group) => group.world),
    TOOL_WORLD_ORDER,
  );
  assert.deepEqual(TOOL_WORLD_ORDER, ["cosmos", "micro", "earth"]);
  for (const group of TOOL_GROUPS) {
    assert.ok(group.tools.length > 0, `nhóm ${group.world} rỗng`);
  }
});

test("mọi công cụ có thẻ trang chủ mang mô tả (cardId) và đúng thế giới đã khai", () => {
  for (const group of TOOL_GROUPS) {
    for (const tool of group.tools) {
      assert.ok(tool.cardId, `${tool.href} thiếu cardId — không có mô tả để hiển thị`);
      assert.equal(tool.world, group.world);
    }
  }
});
