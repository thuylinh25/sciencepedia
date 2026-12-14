import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ROOT_CATEGORY_SLUGS,
  SITE_TOOLS,
  SITE_TOOLS_BY_FIELD,
  TOOL_FIELDS,
  TOOL_FIELD_CATEGORIES,
} from "./site-tools";
import { TOOL_GROUPS } from "./tools-index";

/**
 * Kiểm toán UX di động 2026-12-09 (C-2, Medium #1): trang `/tools` là
 * danh sách công cụ thứ ba của site, và hai danh sách trước nó đều từng
 * lệch khỏi registry `SITE_TOOLS` lặng lẽ (Phòng phản ứng thiếu trên
 * trang chủ — xem `explore-cards.test.ts`). Các test dưới đây khoá
 * trang `/tools` vào registry theo đúng cách lưới trang chủ đã được
 * khoá: thêm công cụ mới vào `SITE_TOOLS` mà quên thẻ trang chủ cho nó
 * trong `CARDS` (nơi giữ mô tả một dòng) thì test đỏ ngay tại đây,
 * thay vì trang mục lục thiếu một công cụ mà không ai biết.
 *
 * Từ 2026-12-14 nhóm là bốn LĨNH VỰC KHOA HỌC (chủ sản phẩm duyệt),
 * thay cho ba thế giới hành trình của bản đầu. Thứ tự nhóm và thứ tự
 * công cụ trong từng nhóm được khoá nguyên văn dưới đây: đổi thứ tự là
 * một quyết định sản phẩm, không phải hệ quả phụ của việc sửa registry.
 */

const APPROVED_GROUPS: [string, string[]][] = [
  [
    "astronomy",
    [
      "/solar-system",
      "/milky-way",
      "/universe",
      "/space-map",
      "/night-sky",
      "/zoom",
    ],
  ],
  ["earth", ["/earth-live", "/earth-climate"]],
  ["life", ["/human-atlas", "/micro-world"]],
  ["chemistry", ["/periodic-table", "/reaction-lab", "/electron-configuration"]],
];

test("mọi công cụ thuộc đúng một lĩnh vực, bốn nhóm phủ đủ 13 công cụ đúng một lần", () => {
  const fieldIds = new Set<string>(TOOL_FIELDS.map((field) => field.id));
  for (const tool of SITE_TOOLS) {
    assert.ok(
      fieldIds.has(tool.field),
      `${tool.href} khai lĩnh vực lạ "${tool.field}"`,
    );
  }
  const groupedHrefs = SITE_TOOLS_BY_FIELD.flatMap((group) =>
    group.tools.map((tool) => tool.href),
  );
  assert.equal(
    new Set(groupedHrefs).size,
    groupedHrefs.length,
    "một công cụ xuất hiện ở hai nhóm lĩnh vực khác nhau",
  );
  assert.deepEqual(
    new Set(groupedHrefs),
    new Set(SITE_TOOLS.map((tool) => tool.href)),
    "bốn nhóm lĩnh vực không phủ đủ mọi công cụ trong SITE_TOOLS",
  );
  assert.equal(SITE_TOOLS.length, 13);
});

test("thứ tự nhóm và công cụ trong nhóm đúng bản đã duyệt 2026-12-14", () => {
  assert.deepEqual(
    SITE_TOOLS_BY_FIELD.map((group) => [
      group.field,
      group.tools.map((tool) => tool.href),
    ]),
    APPROVED_GROUPS,
  );
  assert.deepEqual(
    TOOL_FIELDS.map((field) => field.id),
    ["astronomy", "earth", "life", "chemistry"],
  );
  for (const group of SITE_TOOLS_BY_FIELD) {
    assert.ok(group.tools.length > 0, `nhóm ${group.field} rỗng`);
    for (const tool of group.tools) {
      assert.equal(tool.field, group.field);
    }
  }
});

test("mọi công cụ trong SITE_TOOLS xuất hiện đúng một lần trong các nhóm của /tools", () => {
  const groupedHrefs = TOOL_GROUPS.flatMap((group) =>
    group.tools.map((tool) => tool.href),
  );
  assert.equal(
    new Set(groupedHrefs).size,
    groupedHrefs.length,
    "một công cụ xuất hiện ở hai nhóm khác nhau trên /tools",
  );
  assert.deepEqual(
    new Set(groupedHrefs),
    new Set(SITE_TOOLS.map((tool) => tool.href)),
    "công cụ trong SITE_TOOLS thiếu thẻ trong CARDS nên vắng mặt ở /tools",
  );
  // /tools đọc cùng phép nhóm với menu header: cùng nhóm, cùng thứ tự.
  assert.deepEqual(
    TOOL_GROUPS.map((group) => [
      group.field,
      group.tools.map((tool) => tool.href),
    ]),
    APPROVED_GROUPS,
  );
});

test("mọi công cụ có thẻ trang chủ mang mô tả (cardId) và đúng lĩnh vực đã khai", () => {
  for (const group of TOOL_GROUPS) {
    for (const tool of group.tools) {
      assert.ok(tool.cardId, `${tool.href} thiếu cardId — không có mô tả để hiển thị`);
      assert.equal(tool.field, group.field);
    }
  }
});

/**
 * Ánh xạ lĩnh vực công cụ ↔ danh mục gốc (kiểm toán kiến trúc 2026-12-14,
 * P1-7): mọi lĩnh vực phải có ánh xạ, mọi slug phải là danh mục gốc thật,
 * không danh mục nào bị hai lĩnh vực giành nhau. Hai danh mục chưa có
 * công cụ (vat-ly, cong-nghe-va-ky-thuat) được phép vắng — đó là khoảng
 * trống đã ghi rõ, không phải lệch lặng lẽ.
 */
test("ánh xạ lĩnh vực công cụ ↔ danh mục gốc đầy đủ và không chồng chéo", () => {
  const mapped: string[] = [];
  for (const field of TOOL_FIELDS) {
    const categories = TOOL_FIELD_CATEGORIES[field.id];
    assert.ok(categories.length > 0, `lĩnh vực ${field.id} chưa ánh xạ danh mục`);
    for (const slug of categories) {
      assert.ok(
        (ROOT_CATEGORY_SLUGS as readonly string[]).includes(slug),
        `${slug} không phải danh mục gốc`,
      );
      assert.ok(!mapped.includes(slug), `${slug} bị ánh xạ hai lần`);
      mapped.push(slug);
    }
  }
});
