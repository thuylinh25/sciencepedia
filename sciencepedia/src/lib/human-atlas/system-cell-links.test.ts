import { test } from "node:test";
import assert from "node:assert/strict";

import { SYSTEM_CELL_MODELS, cellModelsForSystem } from "./system-cell-links";
import { SYSTEM_ORDER, isBrowsableSystem } from "./systems";
import { MICRO_MODELS, microModelById } from "@/lib/micro-world";

/**
 * Kiểm toán UX di động 2026-12-09, Major #1: thẻ hệ ở trang Atlas nối
 * XUỐNG các mô hình tế bào ở hub vi mô (`SYSTEM_CELL_MODELS`). Bảng nối
 * là danh sách chép tay đứng cạnh registry `MICRO_MODELS` — các test
 * dưới đây khoá nó vào registry đó: gỡ/đổi một mô hình ở hub mà quên
 * bảng nối là test đỏ, thay vì để link mồ côi trỏ vào 404 trên trang
 * Atlas. Nhóm test cuối khoá các quyết định KHÔNG nối vì trung thực
 * giải phẫu (xem phần đầu `system-cell-links.ts`).
 */
test("mọi hệ trong bảng nối đều là hệ mở được của Atlas", () => {
  for (const id of Object.keys(SYSTEM_CELL_MODELS)) {
    assert.ok(
      isBrowsableSystem(id),
      `hệ "${id}" không phải hệ mở được (không có trong SYSTEM_IDS hoặc đã bị gỡ)`,
    );
    assert.ok(
      (SYSTEM_ORDER as string[]).includes(id),
      `hệ "${id}" không có thẻ ở trang giới thiệu Atlas`,
    );
  }
});

test("mọi mô hình được nối đều có thật trong MICRO_MODELS, đang live và có href", () => {
  for (const [systemId, modelIds] of Object.entries(SYSTEM_CELL_MODELS)) {
    assert.ok(modelIds && modelIds.length > 0, `hệ "${systemId}" khai danh sách rỗng`);
    for (const modelId of modelIds ?? []) {
      const model = microModelById(modelId);
      assert.ok(model, `hệ "${systemId}" nối tới mô hình lạ "${modelId}"`);
      assert.equal(model.status, "live", `mô hình "${modelId}" chưa live`);
      assert.ok(model.href, `mô hình "${modelId}" không có href`);
    }
  }
});

test("không mô hình nào bị nối trùng trong cùng một hệ, href khớp id", () => {
  for (const [systemId, modelIds] of Object.entries(SYSTEM_CELL_MODELS)) {
    assert.equal(
      new Set(modelIds).size,
      (modelIds ?? []).length,
      `hệ "${systemId}" nối trùng một mô hình hai lần`,
    );
    for (const modelId of modelIds ?? []) {
      const model = microModelById(modelId);
      // animal-cell là trang riêng /animal-cell; mọi mô hình còn lại
      // sống ở /micro-world/<id> — href lệch id là dấu hiệu chép sai.
      const expected = modelId === "animal-cell" ? "/animal-cell" : `/micro-world/${modelId}`;
      assert.equal(model?.href, expected, `href của "${modelId}" không khớp id`);
    }
  }
});

test("cellModelsForSystem trả đúng các mô hình đã khai, theo thứ tự khai", () => {
  for (const [systemId, modelIds] of Object.entries(SYSTEM_CELL_MODELS)) {
    assert.deepEqual(
      cellModelsForSystem(systemId as keyof typeof SYSTEM_CELL_MODELS).map((m) => m.id),
      modelIds,
    );
  }
  // Hệ không có mục trong bảng nối → không mô hình nào.
  for (const id of SYSTEM_ORDER) {
    if (!(id in SYSTEM_CELL_MODELS)) {
      assert.deepEqual(cellModelsForSystem(id), [], `hệ "${id}" đáng lẽ không có link tế bào`);
    }
  }
});

test("các quyết định không nối vì trung thực giải phẫu được giữ nguyên", () => {
  const allLinked = Object.values(SYSTEM_CELL_MODELS).flat();
  // Mô hình Atlas là cơ thể nam — tế bào trứng không được nối vào hệ sinh sản.
  assert.ok(!allLinked.includes("egg-cell"), "egg-cell bị nối dù mô hình Atlas là cơ thể nam");
  // Tế bào que thuộc nhãn cầu/hệ cảm giác (đã gỡ), không phải hệ thần kinh.
  assert.ok(!allLinked.includes("rod-cell"), "rod-cell bị nối dù thuộc hệ cảm giác đã gỡ");
  // Không có "hệ máu" trong Atlas — hồng cầu/tiểu cầu không mượn sang hệ nào.
  assert.ok(!allLinked.includes("red-blood-cell"), "red-blood-cell bị nối dù Atlas không có hệ máu");
  assert.ok(!allLinked.includes("platelet"), "platelet bị nối dù Atlas không có hệ máu");
  // Tế bào động vật tổng quát không thuộc riêng hệ nào.
  assert.ok(!allLinked.includes("animal-cell"), "animal-cell bị nối dù là mô hình tổng quát");
  // Mọi mô hình được nối đều là TẾ BÀO (không thuộc nhóm phân tử của hub).
  const moleculeIds = new Set(
    MICRO_MODELS.filter((m) => m.group === "molecules").map((m) => m.id),
  );
  for (const modelId of allLinked) {
    assert.ok(!moleculeIds.has(modelId), `"${modelId}" là mô hình phân tử, dưới cấp tế bào`);
  }
});
