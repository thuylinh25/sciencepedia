import { test } from "node:test";
import assert from "node:assert/strict";

import { CELL_TYPES } from "./cell-types";

/**
 * Khung cuối panel chỉ còn dòng ghi công: chủ trang quyết
 * 2026-12-18 bỏ ghi chú trình bày dài ở MỌI mô hình (nơron đi
 * trước ở PR #469, lympho là ca kích hoạt đợt này). Dữ liệu không
 * còn trường presentationNote; dòng nguồn/giấy phép nằm ở `credit`
 * và test dưới khoá nó. Mô hình sơ đồ tự dựng: credit ghi rõ
 * "Mô hình sơ đồ … — Sciencepedia (CC BY 4.0)".
 */
test("không mô hình nào còn presentationNote (khung chỉ ghi công)", () => {
  assert.ok(CELL_TYPES.length >= 31);
  for (const type of CELL_TYPES) {
    assert.ok(
      !("presentationNote" in type),
      `${type.id} còn presentationNote`,
    );
  }
});

test("mọi mô hình có credit + giấy phép hiển thị được", () => {
  for (const type of CELL_TYPES) {
    assert.ok(type.credit.author, `${type.id} thiếu tác giả`);
    assert.ok(type.credit.license, `${type.id} thiếu giấy phép`);
    assert.ok(type.credit.url.startsWith("https://"), `${type.id} credit url`);
  }
});
