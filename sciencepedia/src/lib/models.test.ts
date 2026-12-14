import { test } from "node:test";
import assert from "node:assert/strict";
import { SCALE_RUNGS } from "./models";
import { SITE_TOOLS, TOOL_VIEW_IDS, isToolViewId } from "./site-tools";

/**
 * Kiểm toán kiến trúc 2026-12-14, P1-2: danh sách mục lục chép tay
 * thứ ba (`MODEL_STEPS` + `EXPLORE_TOOLS`) đã xoá khỏi `lib/models.ts`
 * — mục lục duy nhất là `/tools` hai chế độ xem, suy từ registry
 * `SITE_TOOLS` + `CARDS` và `MICRO_MODELS` (khoá ở
 * `tools-index.test.ts`). Module này chỉ còn `SCALE_RUNGS`, thang tỉ
 * lệ giảng giải của `ScaleLadder`; các test dưới giữ hai thứ còn
 * sống: thang đó và id đếm lượt xem suy từ registry.
 */

test("bậc thang kích thước: id không trùng, song ngữ đủ, đích là route thật", () => {
  const ids = SCALE_RUNGS.map((rung) => rung.id);
  assert.equal(new Set(ids).size, ids.length, "id nấc thang trùng nhau");
  const toolHrefs = new Set<string>(SITE_TOOLS.map((tool) => tool.href));
  for (const rung of SCALE_RUNGS) {
    assert.ok(rung.name && rung.nameEn, `${rung.id} thiếu tên song ngữ`);
    assert.ok(rung.size && rung.sizeEn, `${rung.id} thiếu kích thước song ngữ`);
    assert.ok(rung.note && rung.noteEn, `${rung.id} thiếu ghi chú song ngữ`);
    if (rung.href) {
      const path = rung.href.split(/[?#]/)[0];
      assert.ok(
        toolHrefs.has(path),
        `${rung.id} dẫn tới ${rung.href} — không phải trang công cụ nào`,
      );
    }
  }
});

test("id đếm lượt xem suy đúng từ registry SITE_TOOLS, không trùng", () => {
  assert.deepEqual(
    [...TOOL_VIEW_IDS],
    SITE_TOOLS.map((tool) => tool.href.slice(1)),
  );
  assert.equal(new Set(TOOL_VIEW_IDS).size, TOOL_VIEW_IDS.length);
  for (const id of TOOL_VIEW_IDS) assert.equal(isToolViewId(id), true);
});

test("id lạ không được đếm lượt xem", () => {
  assert.equal(isToolViewId("khong-co-cong-cu-nay"), false);
  assert.equal(isToolViewId(""), false);
  assert.equal(isToolViewId("models"), false);
});
