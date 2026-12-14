import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";

import { orbitPoint } from "./scene-orbits";
import { framingDistance } from "./camera-rig";

/**
 * Hồi quy lỗi "hành tinh nhấp nhô lên xuống" (2026-12-14).
 *
 * Hai chuyển động theo trục y phải phân biệt rõ:
 *  - Tâm hành tinh lên/xuống theo độ nghiêng quỹ đạo: thật, chậm (chu kỳ
 *    bằng chu kỳ quỹ đạo), biên độ = b·sin(i). Giữ nguyên.
 *  - Cực hành tinh đảo quanh: giả, do gộp nghiêng trục + tự quay vào một
 *    Euler XYZ. Đã sửa bằng cách tách nhóm nghiêng cha / mesh tự quay con
 *    trong scene-bodies.tsx; test dưới khoá phần toán của cả hai.
 */

test("orbitPoint: biên độ y đúng b·sin(độ nghiêng), chu kỳ một vòng quỹ đạo", () => {
  const a = 34.7; // Sao Thổ, chế độ giáo dục
  const e = 0.0565;
  const incl = THREE.MathUtils.degToRad(2.49);
  const b = a * Math.sqrt(1 - e * e);
  let maxY = 0;
  let prevY = orbitPoint(a, e, incl, 0).y;
  let signChanges = 0;
  for (let i = 1; i <= 720; i += 1) {
    const y = orbitPoint(a, e, incl, (i / 720) * Math.PI * 2).y;
    maxY = Math.max(maxY, Math.abs(y));
    if (Math.sign(y) !== Math.sign(prevY) && y !== 0) signChanges += 1;
    prevY = y;
  }
  assert.ok(Math.abs(maxY - b * Math.sin(incl)) < 0.01, `maxY=${maxY}`);
  // Lên rồi xuống đúng một lần mỗi vòng — không dao động phụ.
  assert.equal(signChanges, 2);
});

test("orbitPoint: độ nghiêng 0 thì y luôn 0 (Trái Đất không nhấp nhô)", () => {
  for (let i = 0; i < 36; i += 1) {
    assert.ok(orbitPoint(11.2, 0.0167, 0, (i / 36) * Math.PI * 2).y === 0);
  }
});

test("nghiêng trục ở nhóm cha: cực cố định khi tự quay", () => {
  // Cấu trúc đã sửa: group rotation.z = tilt, mesh con rotation.y = spin.
  // Cực (0,1,0) sau biến đổi phải không đổi theo góc tự quay.
  const tilt = THREE.MathUtils.degToRad(26.7); // Sao Thổ
  const parent = new THREE.Object3D();
  parent.rotation.z = tilt;
  const child = new THREE.Object3D();
  parent.add(child);
  const poles: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i += 1) {
    child.rotation.y = (i / 12) * Math.PI * 2;
    parent.updateMatrixWorld(true);
    poles.push(
      new THREE.Vector3(0, 1, 0).applyQuaternion(
        child.getWorldQuaternion(new THREE.Quaternion()),
      ),
    );
  }
  for (const pole of poles) {
    assert.ok(pole.distanceTo(poles[0]) < 1e-9, `pole=${pole.toArray()}`);
  }
  // Và cực đúng là nghiêng 26,7° khỏi trục y.
  const angle = poles[0].angleTo(new THREE.Vector3(0, 1, 0));
  assert.ok(Math.abs(angle - tilt) < 1e-9);
});


test("framingDistance: đĩa chiếm ~45% chiều cao khung, có sàn cho thiên thể nhỏ", () => {
  // Sao Kim r=0,62: sàn 3,2; Sao Mộc r=1,9: 8,36; vành Sao Thổ 3,76: 16,5.
  assert.equal(framingDistance(0.62), 3.2);
  assert.ok(Math.abs(framingDistance(1.9) - 8.36) < 1e-9);
  assert.ok(Math.abs(framingDistance(3.76) - 16.544) < 1e-9);
  // Hành tinh lùn r=0,22 vẫn đóng khung được nhờ sàn.
  assert.equal(framingDistance(0.22), 3.2);
});
