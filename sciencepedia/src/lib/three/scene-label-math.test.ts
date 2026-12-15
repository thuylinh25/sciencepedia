import assert from "node:assert/strict";
import test from "node:test";

import { labelTranslate } from "./scene-label-math";

test("vị trí nhãn giữ phần phân số điểm ảnh, không nhảy bước 1 px", () => {
  // Neo trôi chậm ~4,4 px/s ở 60 fps là ~0,073 px/khung. Lượng tử hoá về
  // điểm ảnh nguyên (PR #442) làm nhãn đứng yên ~14 khung rồi nhảy 1 px —
  // đúng lỗi "rung lắc" Linh báo lại. Vị trí phải liên tục từng khung.
  const frames = Array.from({ length: 15 }, (_, i) =>
    labelTranslate(321 + i * 0.073, 198 - i * 0.073),
  );
  for (let i = 1; i < frames.length; i++) {
    const dx = frames[i].x - frames[i - 1].x;
    const dy = frames[i].y - frames[i - 1].y;
    assert.ok(dx > 0 && dx < 0.2, `dx khung ${i} = ${dx}`);
    assert.ok(dy < 0 && dy > -0.2, `dy khung ${i} = ${dy}`);
  }
});

test("labelTranslate làm tròn 2 chữ số để chuỗi transform ổn định", () => {
  assert.deepEqual(labelTranslate(321.4567, 198.2049), {
    x: 321.46,
    y: 198.2,
  });
});
