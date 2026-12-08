import assert from "node:assert/strict";
import { test } from "node:test";

import { boxFitDistance, pointsFitDistance } from "./camera-fit";

const CUBE = { x: 2, y: 2, z: 2 };
const ORIGIN = { x: 0, y: 0, z: 0 };
const DIR_Z = { x: 0, y: 0, z: 1 };

test("hộp lập phương nhìn thẳng: khoảng cách đủ cho cả hai chiều", () => {
  // Khối 2×2×2, fov 38, khung vuông: góc hộp bind chặt nhất cần
  // 1 + 1/tan(19°) ≈ 3.904, nhân lề 1.12 ≈ 4.37
  const d = boxFitDistance({
    size: CUBE,
    center: ORIGIN,
    pivot: ORIGIN,
    dir: DIR_Z,
    fovDeg: 38,
    aspect: 1,
  });
  assert.ok(Math.abs(d - 4.373) < 0.01, `d=${d}`);
  // Tại khoảng cách đó, góc hộp xa nhất vẫn trong khung:
  // hình chiếu nửa chiều cao = 1 / (d - 1) theo tan — phải ≤ tan(19°)
  assert.ok(1 / (d / 1.12 - 1) <= Math.tan((19 * Math.PI) / 180) + 1e-9);
});

test("khung dọc hẹp cần lùi xa hơn khung ngang cho mô hình rộng", () => {
  const wide = { x: 8, y: 2, z: 2 };
  const portrait = boxFitDistance({
    size: wide,
    center: ORIGIN,
    pivot: ORIGIN,
    dir: DIR_Z,
    fovDeg: 38,
    aspect: 0.68,
  });
  const landscape = boxFitDistance({
    size: wide,
    center: ORIGIN,
    pivot: ORIGIN,
    dir: DIR_Z,
    fovDeg: 38,
    aspect: 1.8,
  });
  assert.ok(portrait > landscape, `${portrait} > ${landscape}`);
});

test("pivot lệch tâm hộp: khoảng cách tăng tương ứng", () => {
  const centered = boxFitDistance({
    size: CUBE,
    center: ORIGIN,
    pivot: ORIGIN,
    dir: DIR_Z,
    fovDeg: 38,
    aspect: 1,
  });
  const offset = boxFitDistance({
    size: CUBE,
    center: ORIGIN,
    pivot: { x: 0, y: -3, z: 0 },
    dir: DIR_Z,
    fovDeg: 38,
    aspect: 1,
  });
  assert.ok(offset > centered, `${offset} > ${centered}`);
});

test("đám điểm: hai điểm cực trị cho cùng kết quả như hộp tương ứng", () => {
  // Đám điểm là 8 góc của khối 2×2×2 — phải khớp boxFitDistance của hộp đó
  const pts: number[] = [];
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) pts.push(sx, sy, sz);
  const byPoints = pointsFitDistance({
    points: pts,
    pivot: ORIGIN,
    dir: DIR_Z,
    fovDeg: 38,
    aspect: 1,
  });
  const byBox = boxFitDistance({
    size: CUBE,
    center: ORIGIN,
    pivot: ORIGIN,
    dir: DIR_Z,
    fovDeg: 38,
    aspect: 1,
  });
  assert.ok(Math.abs(byPoints - byBox) < 1e-9, `${byPoints} vs ${byBox}`);
});

test("đám điểm thưa (chỉ mặt phẳng) cần khoảng cách nhỏ hơn hộp đầy đủ", () => {
  // Mô hình dẹt nằm trong mặt phẳng z=0: không có độ sâu nên khoảng
  // cách khớp theo điểm phải nhỏ hơn khớp theo hộp 2×2×2.
  const flat: number[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) flat.push(sx, sy, 0);
  const d = pointsFitDistance({
    points: flat,
    pivot: ORIGIN,
    dir: DIR_Z,
    fovDeg: 38,
    aspect: 1,
  });
  const boxD = boxFitDistance({
    size: CUBE,
    center: ORIGIN,
    pivot: ORIGIN,
    dir: DIR_Z,
    fovDeg: 38,
    aspect: 1,
  });
  assert.ok(d < boxD, `${d} < ${boxD}`);
});

test("hướng nhìn song song trục Y không sinh NaN", () => {
  const d = boxFitDistance({
    size: CUBE,
    center: ORIGIN,
    pivot: ORIGIN,
    dir: { x: 0, y: 1, z: 0 },
    fovDeg: 38,
    aspect: 1,
  });
  assert.ok(Number.isFinite(d) && d > 0, `d=${d}`);
});
