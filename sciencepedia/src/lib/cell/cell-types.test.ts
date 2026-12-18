import { test } from "node:test";
import assert from "node:assert/strict";

import { CELL_TYPES } from "./cell-types";

/**
 * Trung thực trình bày (kiểm toán §14 P2-3): mọi mô hình vi mô phải
 * có presentationNote song ngữ — thay đổi so với gốc (tô lại màu,
 * giảm lưới) hoặc cách trang trình bày (gom phần, đóng băng khoảnh
 * khắc, màu minh hoạ, cấu trúc PDB). 12 mô hình cuối được bổ sung
 * 2026-12-14; test này chặn mô hình mới thiếu note.
 * Ngoại lệ duy nhất: neuron — chủ trang quyết 2026-12-18 khung cuối
 * panel chỉ giữ dòng ghi công, bỏ phần ghi chú còn lại.
 */
test("mọi mô hình có presentationNote song ngữ không rỗng", () => {
  assert.ok(CELL_TYPES.length >= 31);
  for (const type of CELL_TYPES) {
    if (type.id === "neuron") {
      assert.equal(type.presentationNote, undefined);
      continue;
    }
    assert.ok(type.presentationNote, `${type.id} thiếu presentationNote`);
    assert.ok(
      type.presentationNote.vi.trim().length > 40,
      `${type.id} presentationNote.vi quá ngắn`,
    );
    assert.ok(
      type.presentationNote.en.trim().length > 40,
      `${type.id} presentationNote.en quá ngắn`,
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
