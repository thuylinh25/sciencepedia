import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EXPLORE_TOOLS,
  MODEL_STEPS,
  TOOL_VIEW_IDS,
  isToolViewId,
  toolImage,
} from "./models";
import { SITE_TOOLS } from "./site-tools";

test("mọi trang công cụ có ảnh chia sẻ thật, không rơi về ảnh OG chữ", () => {
  for (const { href } of [...MODEL_STEPS, ...EXPLORE_TOOLS]) {
    assert.match(toolImage(href) ?? "", /^https:\/\/.+\.(jpe?g|png|webp)$/, href);
  }
});

test("đường dẫn không phải công cụ thì không có ảnh riêng", () => {
  assert.equal(toolImage("/articles"), undefined);
});

test("danh sách đếm lượt xem phủ đúng mọi mô hình và công cụ, không trùng", () => {
  const registryIds = [...MODEL_STEPS, ...EXPLORE_TOOLS].map((t) => t.id);
  assert.deepEqual([...TOOL_VIEW_IDS], registryIds);
  assert.equal(new Set(TOOL_VIEW_IDS).size, TOOL_VIEW_IDS.length);
  for (const id of registryIds) assert.equal(isToolViewId(id), true);
});

/**
 * Kiểm toán UX di động 2026-12-09 (C-2/H-6): trang /models dựng danh sách
 * công cụ từ `MODEL_STEPS` + `EXPLORE_TOOLS` — một bản chép tay thứ hai
 * của registry `SITE_TOOLS`, đứng cạnh bản chép ở lưới trang chủ
 * (`explore-cards.ts`, được khoá bởi `explore-cards.test.ts`). Sau PR
 * #327 thành viên của hai danh sách này đã đủ 12 công cụ, nhưng đủ là
 * tình cờ của lần thêm gần nhất chứ không có gì giữ: test này khoá tập
 * href của /models bằng đúng tập href của registry, không trùng.
 */
test("MODEL_STEPS + EXPLORE_TOOLS phủ đúng mọi công cụ trong SITE_TOOLS, không trùng", () => {
  const hrefs = [...MODEL_STEPS, ...EXPLORE_TOOLS].map((tool) => tool.href);
  assert.equal(new Set(hrefs).size, hrefs.length, "href công cụ /models trùng nhau");
  assert.deepEqual(
    new Set(hrefs),
    new Set(SITE_TOOLS.map((tool) => tool.href)),
  );
});

test("id lạ không được đếm lượt xem", () => {
  assert.equal(isToolViewId("khong-co-cong-cu-nay"), false);
  assert.equal(isToolViewId(""), false);
});
