import { test } from "node:test";
import assert from "node:assert/strict";

import { createSmoothDelta } from "./smooth-delta";

test("smoothDelta kẹp delta dài ở 1/30 và làm mượt bằng EMA", () => {
  const smooth = createSmoothDelta();
  // Khung đầu: EMA từ 1/60 về phía delta đã kẹp 1/30.
  const first = smooth(1, 0);
  assert.ok(first > 1 / 60 && first < 1 / 30, `first=${first}`);
  // Cùng elapsedTime (cùng khung) trả cùng giá trị, không cập nhật EMA.
  assert.equal(smooth(1, 0), first);
  // Delta đều 1/60 kéo EMA hội tụ về 1/60.
  let value = first;
  for (let i = 1; i <= 60; i++) value = smooth(1 / 60, i / 60);
  assert.ok(Math.abs(value - 1 / 60) < 0.001, `value=${value}`);
});

test("mỗi instance EMA độc lập (đồng hồ cảnh khác nhau không ghi chung)", () => {
  const a = createSmoothDelta();
  const b = createSmoothDelta();
  a(1 / 30, 10);
  a(1 / 30, 10.033);
  // b chưa từng chạy: khung đầu của b vẫn từ mốc 1/60 như instance mới.
  const fresh = createSmoothDelta();
  assert.equal(b(1 / 30, 10), fresh(1 / 30, 10));
});
