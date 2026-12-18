import assert from "node:assert/strict";
import { test } from "node:test";

import {
  boxFitDistance,
  orbitFitDistance,
  pointsFitDistance,
  pointsOrbitFitDistance,
  spheresBox,
} from "./camera-fit";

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

/* ------------------------------------------------------------------ */
/*  orbitFitDistance — khung giữ đúng ở mọi phương vị tự xoay          */
/* ------------------------------------------------------------------ */

// Hướng nhà của Reaction Lab: camera [0, 0.7, 7.4] nhìn về gốc.
const LAB_DIR = (() => {
  const l = Math.hypot(0, 0.7, 7.4);
  return { x: 0, y: 0.7 / l, z: 7.4 / l };
})();

test("orbitFit không bao giờ gần hơn boxFit ở chính hướng đó", () => {
  const size = { x: 5.77, y: 2.49, z: 1.3 };
  const orbit = orbitFitDistance({
    size,
    center: ORIGIN,
    pivot: ORIGIN,
    dir: LAB_DIR,
    fovDeg: 40,
    aspect: 1.05,
  });
  const front = boxFitDistance({
    size,
    center: ORIGIN,
    pivot: ORIGIN,
    dir: LAB_DIR,
    fovDeg: 40,
    aspect: 1.05,
  });
  assert.ok(orbit >= front, `${orbit} >= ${front}`);
});

test("orbitFit: tại khoảng cách trả về, mọi phương vị đều lọt khung", () => {
  // Hộp bao hợp nhất (chất tham gia ∪ sản phẩm, cộng bán kính nguyên tử)
  // của cảnh morph nước trong Reaction Lab — cảnh bị cắt trong ảnh chủ
  // sở hữu báo 2026-12-09.
  const size = { x: 5.77, y: 2.49, z: 1.3 };
  const center = { x: -0.165, y: -0.055, z: -0.05 };
  const d = orbitFitDistance({
    size,
    center,
    pivot: center,
    dir: LAB_DIR,
    fovDeg: 40,
    aspect: 1.05,
  });
  // Hồi quy: cự ly cố định cũ của Lab (7,4) KHÔNG đủ cho hộp này ở tỉ lệ
  // khung của ảnh báo lỗi — đó chính là nguyên nhân mô hình bị khuyết.
  assert.ok(d > 7.43, `orbitFit ${d} phải lớn hơn cự ly cũ 7,43`);
  assert.ok(Math.abs(d - 9.39) < 0.06, `d=${d}`);
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    const dir = {
      x: LAB_DIR.x * Math.cos(a) + LAB_DIR.z * Math.sin(a),
      y: LAB_DIR.y,
      z: -LAB_DIR.x * Math.sin(a) + LAB_DIR.z * Math.cos(a),
    };
    const need = boxFitDistance({
      size,
      center,
      pivot: center,
      dir,
      fovDeg: 40,
      aspect: 1.05,
      margin: 1,
    });
    assert.ok(need <= d / 1.12 + 1e-9, `phương vị ${k * 30}°: ${need} <= ${d / 1.12}`);
  }
});

/* ------------------------------------------------------------------ */
/*  spheresBox — hộp đường morph phủ mọi trạng thái của hoạt cảnh      */
/* ------------------------------------------------------------------ */

test("spheresBox: tập rỗng → null; một cầu → hộp đúng theo bán kính", () => {
  assert.equal(spheresBox([]), null);
  const box = spheresBox([{ center: { x: 1, y: 2, z: 3 }, radius: 0.5 }]);
  assert.deepEqual(box, {
    min: { x: 0.5, y: 1.5, z: 2.5 },
    max: { x: 1.5, y: 2.5, z: 3.5 },
  });
});

test("spheresBox: hộp hai đầu mút phủ mọi vị trí nội suy của đoạn lerp", () => {
  // Nguyên tử H của cảnh morph nước: bay thẳng từ (-2.75, 0.85, 0) sang
  // (-1.88, 0.54, 0), bán kính 0,3. Mọi vị trí trung gian (đã cộng bán
  // kính) phải nằm trong hộp hợp nhất của hai đầu mút — đây là tính
  // chất để hộp đường morph phủ trạng thái giữa hoạt cảnh, thứ mà fit
  // theo riêng trạng thái đầu (chất tham gia) bỏ sót.
  const from = { x: -2.75, y: 0.85, z: 0 };
  const to = { x: -1.88, y: 0.54, z: 0 };
  const r = 0.3;
  const box = spheresBox([
    { center: from, radius: r },
    { center: to, radius: r },
  ]);
  assert.ok(box);
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const c = {
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
      z: from.z + (to.z - from.z) * t,
    };
    assert.ok(c.x - r >= box.min.x - 1e-9 && c.x + r <= box.max.x + 1e-9);
    assert.ok(c.y - r >= box.min.y - 1e-9 && c.y + r <= box.max.y + 1e-9);
    assert.ok(c.z - r >= box.min.z - 1e-9 && c.z + r <= box.max.z + 1e-9);
  }
});

test("spheresBox: đỉnh cung bay phải được khai như một trạng thái riêng", () => {
  // Electron của cảnh muối bay theo cung sin: điểm giữa cao hơn đoạn
  // thẳng nối hai đầu 0,3. Hộp chỉ gồm hai đầu mút KHÔNG phủ đỉnh cung
  // (đây là cực trị giữa đường mà hợp nhất hai trạng thái yên bỏ sót);
  // đưa đỉnh cung vào tập cầu thì phủ được.
  const a = { x: -2.0, y: 0.85, z: 0 };
  const b = { x: 1.35, y: 0.5, z: 0 };
  const peak = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 0.3, z: 0 };
  const r = 0.07;
  const endsOnly = spheresBox([
    { center: a, radius: r },
    { center: b, radius: r },
  ]);
  assert.ok(endsOnly && peak.y + r > endsOnly.max.y + 1e-9);
  const withPeak = spheresBox([
    { center: a, radius: r },
    { center: b, radius: r },
    { center: peak, radius: r },
  ]);
  assert.ok(withPeak && peak.y + r <= withPeak.max.y + 1e-9);
});

test("orbitFit: hộp cao (cảnh gỉ) cần xa hơn ở phương vị ngang so với hướng trước", () => {
  // Hộp cảnh gỉ sắt gồm cả dải chú thích dưới thanh sắt: cao 4,24 —
  // nhìn từ cạnh, chiều cao + chiều sâu cùng bind nên phải lùi thêm.
  const size = { x: 4.86, y: 4.24, z: 1.58 };
  const orbit = orbitFitDistance({
    size,
    center: ORIGIN,
    pivot: ORIGIN,
    dir: LAB_DIR,
    fovDeg: 40,
    aspect: 1.29,
  });
  const front = boxFitDistance({
    size,
    center: ORIGIN,
    pivot: ORIGIN,
    dir: LAB_DIR,
    fovDeg: 40,
    aspect: 1.29,
  });
  assert.ok(orbit > front, `${orbit} > ${front}`);
});

test("pointsOrbitFit: thanh cao xoay quanh Y cần xa hơn khung một hướng", () => {
  // Thanh đứng cao 8, mỏng 1: ở mọi phương vị chiều cao vẫn bind —
  // khoảng cách phải đủ cho nửa chiều cao 4 trong fov 38 (thẻ hub
  // mạch gỗ bị cắt trên/dưới ở hệ số cứng cũ, 2026-12-18).
  const pts: number[] = [];
  for (const y of [-4, 4]) for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) pts.push(x, y, z);
  const d = pointsOrbitFitDistance({
    points: pts,
    pivot: ORIGIN,
    dir: { x: 0.55, y: 0.42, z: 0.72 },
    fovDeg: 38,
    aspect: 1.6,
    margin: 1.09,
  });
  // Nửa chiều cao chiếu lên trục up ≈ 4·cos(cao độ) ≈ 3,6; cần
  // d ≳ 3,6/tan(19°) ≈ 10,5 trước lề — hệ số cứng cũ cho ~10,05.
  assert.ok(d > 11, `d=${d}`);
});
