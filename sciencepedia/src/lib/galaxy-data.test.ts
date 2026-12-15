import assert from "node:assert/strict";
import test from "node:test";

import {
  SUN_ANGLE,
  SUN_RADIUS_UNITS,
  SUN_VERTICAL_UNITS,
  sunOrbitHeight,
  sunOrbitPosition,
  VERTICAL_CYCLES_PER_LAP,
} from "./galaxy-data";

test("pha 0 là vị trí nhà của Mặt Trời trên cựa Orion", () => {
  const [x, y, z] = sunOrbitPosition(0);
  assert.ok(Math.abs(x - Math.cos(SUN_ANGLE) * SUN_RADIUS_UNITS) < 1e-9);
  assert.ok(Math.abs(z - Math.sin(SUN_ANGLE) * SUN_RADIUS_UNITS) < 1e-9);
  assert.ok(Math.abs(y - sunOrbitHeight(SUN_ANGLE)) < 1e-9);
});

test("Mặt Trời dao động xuyên mặt phẳng đĩa đủ 4 lần mỗi vòng", () => {
  let crossings = 0;
  let previous = sunOrbitPosition(0)[1];
  let maxAbs = 0;
  for (let i = 1; i <= 400; i += 1) {
    const y = sunOrbitPosition(i / 400)[1];
    if (previous !== 0 && Math.sign(y) !== Math.sign(previous)) {
      crossings += 1;
    }
    if (y !== 0) previous = y;
    maxAbs = Math.max(maxAbs, Math.abs(y));
  }
  // 4 chu kỳ sin mỗi vòng = 8 lần cắt mặt phẳng, biên độ đúng hằng số vẽ.
  assert.equal(crossings, VERTICAL_CYCLES_PER_LAP * 2);
  assert.ok(Math.abs(maxAbs - SUN_VERTICAL_UNITS) < 0.01);
});

test("bán kính quỹ đạo không đổi trong suốt vòng", () => {
  for (const phase of [0, 0.13, 0.37, 0.71, 0.99]) {
    const [x, , z] = sunOrbitPosition(phase);
    assert.ok(Math.abs(Math.hypot(x, z) - SUN_RADIUS_UNITS) < 1e-9);
  }
});
