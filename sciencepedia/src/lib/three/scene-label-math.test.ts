import assert from "node:assert/strict";
import test from "node:test";

import {
  labelScale,
  labelTransform,
  quantizeLabelScale,
  snapLabelPx,
} from "./scene-label-math";

test("labelScale khớp công thức distanceFactor của drei", () => {
  // Ngân Hà: distanceFactor 14, fov 45, camera cách tâm ~20,6 đơn vị
  const scale = labelScale(14, 45, 20.6);
  assert.ok(Math.abs(scale - 0.82) < 0.01, `scale=${scale}`);
});

test("hệ số co giãn lượng tử hoá theo bậc 0,01 và không bao giờ bằng 0", () => {
  assert.equal(quantizeLabelScale(0.8234), 0.82);
  assert.equal(quantizeLabelScale(0.826), 0.83);
  assert.equal(quantizeLabelScale(0.0001), 0.01);
  // Trong một bậc, mọi giá trị liên tục cho cùng một tỉ lệ vẽ chữ:
  // đây là tính chất chống nhảy hàng điểm ảnh của chữ.
  const samples = [0.821, 0.823, 0.8249];
  assert.equal(new Set(samples.map((s) => quantizeLabelScale(s))).size, 1);
});

test("toạ độ nhãn làm tròn về điểm ảnh nguyên", () => {
  assert.equal(snapLabelPx(100.4), 100);
  assert.equal(snapLabelPx(100.5), 101);
  assert.equal(snapLabelPx(-3.6), -4);
});

test("labelTransform cho vị trí nguyên và tỉ lệ đã lượng tử", () => {
  const t = labelTransform(321.7, 198.2, 0.8234);
  assert.deepEqual(t, { x: 322, y: 198, scale: 0.82 });
  assert.ok(Number.isInteger(t.x) && Number.isInteger(t.y));
});
