import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  chargeSuperscriptOffsetPx,
  ionLabelVisibility,
  labelVisibility,
  projectedRadiusPx,
  type OccluderSphere,
} from "./label-occlusion";

const CAMERA: [number, number, number] = [0, 0, 8];

describe("labelVisibility", () => {
  it("nhãn nằm thẳng sau một cầu bị che hẳn", () => {
    const occluders: OccluderSphere[] = [{ center: [0, 0, 0.53], radius: 0.5 }];
    assert.equal(labelVisibility(CAMERA, [0, 0, -0.53], occluders), 0);
  });

  it("nhãn lệch hẳn khỏi cầu hiện trọn", () => {
    const occluders: OccluderSphere[] = [{ center: [0, 0, 0.53], radius: 0.5 }];
    assert.equal(labelVisibility(CAMERA, [1.06, 0, -0.53], occluders), 1);
  });

  it("cầu ở sau nhãn không che nhãn", () => {
    const occluders: OccluderSphere[] = [{ center: [0, 0, -0.53], radius: 0.5 }];
    assert.equal(labelVisibility(CAMERA, [0, 0, 0.53], occluders), 1);
  });

  it("nhãn sát mép cầu mờ một phần, tăng dần theo độ lệch", () => {
    const occluders: OccluderSphere[] = [{ center: [0, 0, 0], radius: 0.5 }];
    const near = labelVisibility(CAMERA, [0.55, 0, -1], occluders);
    const far = labelVisibility(CAMERA, [0.65, 0, -1], occluders);
    assert.ok(near > 0 && near < 1, `near=${near}`);
    assert.ok(far > near && far <= 1, `far=${far}`);
  });

  it("không có cầu che thì luôn hiện trọn", () => {
    assert.equal(labelVisibility(CAMERA, [0, 0, 0], []), 1);
  });

  // Khối mạng ion 2×2×2 của cảnh muối/MgO: khoảng cách mạng 1,06,
  // tâm khối lệch x +0,4, bán kính ion ~0,50–0,52. Ở hướng camera nhà,
  // nhãn lớp sau (z = −0,53) phải ẩn hẳn — đây là lỗi nhãn xuyên cầu —
  // còn nhãn lớp trước (z = +0,53) hiện trọn.
  it("khối mạng 2×2×2: nhãn lớp sau ẩn, lớp trước hiện ở hướng nhà", () => {
    const s = 1.06;
    const ions: { pos: [number, number, number]; radius: number }[] = [];
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++)
        for (let k = 0; k < 2; k++)
          ions.push({
            pos: [(i - 0.5) * s + 0.4, (j - 0.5) * s, (k - 0.5) * s],
            radius: (i + j + k) % 2 === 0 ? 0.5 : 0.52,
          });
    // Hướng nhà của Lab: camera lệch cao một chút so với tâm khối.
    const camera: [number, number, number] = [0.4, 0.85, 9];
    ions.forEach((ion, idx) => {
      const occluders = ions
        .filter((_, other) => other !== idx)
        .map((o) => ({ center: o.pos, radius: o.radius }));
      const v = labelVisibility(camera, ion.pos, occluders);
      if (ion.pos[2] < 0) {
        assert.equal(v, 0, `ion sau ${idx} tại ${ion.pos} phải ẩn, được ${v}`);
      } else {
        assert.equal(v, 1, `ion trước ${idx} tại ${ion.pos} phải hiện, được ${v}`);
      }
    });
  });

  // Điện tích neo trong không gian màn hình nên độ hiện của nó theo
  // chính ion: ở hướng nhà cả 4 ion lớp trước (gồm ion mạng phụ —
  // trước đây ion phụ không có nhãn điện tích nên Na lớp trước thiếu
  // dấu "+") hiện điện tích trọn, 4 ion lớp sau ẩn cả ký hiệu lẫn
  // điện tích (không xuyên qua lớp trước).
  it("khối mạng 2×2×2: điện tích ẩn theo ion lớp sau, hiện ở lớp trước", () => {
    const ions = latticeIons();
    const camera: [number, number, number] = [0.4, 0.85, 9];
    for (let idx = 0; idx < ions.length; idx++) {
      const ion = ions[idx];
      const occluders = ions
        .filter((_, other) => other !== idx)
        .map((o) => ({ center: o.pos, radius: o.radius }));
      const vis = ionLabelVisibility(camera, ion.pos, occluders);
      if (ion.pos[2] < 0) {
        assert.equal(vis.symbol, 0, `ion sau ${idx}: ký hiệu phải ẩn`);
        assert.equal(vis.charge, 0, `ion sau ${idx}: điện tích phải ẩn theo ion`);
      } else {
        assert.equal(vis.symbol, 1, `ion trước ${idx}: ký hiệu phải hiện`);
        assert.equal(vis.charge, 1, `ion trước ${idx}: điện tích phải hiện trọn`);
      }
    }
  });

  // Hồi quy 2026-12-12: neo điện tích cố định [0,48; 0,48] trong
  // không gian 3D quay ra sau hình chiếu cầu của chính ion khi camera
  // tự xoay tới phương vị ngang, nên dấu +/− lớp trước bị mờ mất —
  // test cũ còn khẳng định hành vi mờ đó. Neo màn hình thì điện tích
  // của ion không bị cầu nào khác che phải hiện trọn ở MỌI phương vị.
  it("nhìn ngang khối: điện tích ion lớp trước vẫn hiện trọn", () => {
    const ion: [number, number, number] = [-0.13, 0.53, 0.53];
    const vis = ionLabelVisibility([-9, 0.85, 0.53], ion, []);
    assert.equal(vis.symbol, 1);
    assert.equal(vis.charge, 1);
  });

  // Quét phương vị quanh khối mạng: điện tích luôn theo ký hiệu của
  // chính ion (lớp hướng về camera hiện trọn, lớp đối diện ẩn), và
  // tâm nhãn điện tích — lệch màn hình theo bán kính đã chiếu — luôn
  // nằm ngoài hình chiếu cầu của chính ion, nên không phương vị nào
  // giấu được dấu +/− sau cầu như neo 3D cũ.
  it("quét phương vị 0–180°: điện tích lớp trước hiện, tâm nhãn ngoài hình chiếu cầu", () => {
    const ions = latticeIons();
    const center: [number, number, number] = [0.4, 0, 0];
    for (const azimuthDeg of [0, 45, 90, 135, 180]) {
      const az = (azimuthDeg * Math.PI) / 180;
      const camera: [number, number, number] = [
        center[0] + Math.sin(az) * 9,
        0.85,
        center[2] + Math.cos(az) * 9,
      ];
      let fullyVisible = 0;
      ions.forEach((ion, idx) => {
        const occluders = ions
          .filter((_, other) => other !== idx)
          .map((o) => ({ center: o.pos, radius: o.radius }));
        const vis = ionLabelVisibility(camera, ion.pos, occluders);
        assert.equal(
          vis.charge,
          vis.symbol,
          `phương vị ${azimuthDeg}° ion ${idx}: điện tích phải theo ký hiệu`,
        );
        if (vis.symbol === 1) fullyVisible++;
        const distance = Math.hypot(
          ion.pos[0] - camera[0],
          ion.pos[1] - camera[1],
          ion.pos[2] - camera[2],
        );
        const radiusPx = projectedRadiusPx(ion.radius, distance, 40, 600);
        const offset = chargeSuperscriptOffsetPx(radiusPx);
        const offsetMagnitude = Math.hypot(offset.x, offset.y);
        assert.ok(
          offsetMagnitude > radiusPx,
          `phương vị ${azimuthDeg}° ion ${idx}: tâm nhãn (${offsetMagnitude.toFixed(1)}px) phải ngoài hình chiếu cầu (${radiusPx.toFixed(1)}px)`,
        );
        assert.ok(offset.x > 0 && offset.y < 0, "nhãn phải lệch lên-phải");
      });
      assert.ok(
        fullyVisible >= 4,
        `phương vị ${azimuthDeg}°: ít nhất 4 ion hiện trọn, được ${fullyVisible}`,
      );
    }
  });
});

describe("projectedRadiusPx + chargeSuperscriptOffsetPx", () => {
  it("bán kính đã chiếu đúng hình học: cầu 0,5 ở cự ly 9, fov 40, khung 600px ≈ 46px", () => {
    const r = projectedRadiusPx(0.5, 9, 40, 600);
    assert.ok(Math.abs(r - 45.9) < 0.5, `r=${r}`);
  });

  it("cầu gần camera hơn thì hình chiếu lớn hơn; khung cao hơn thì lớn hơn", () => {
    assert.ok(projectedRadiusPx(0.5, 5, 40, 600) > projectedRadiusPx(0.5, 9, 40, 600));
    assert.ok(projectedRadiusPx(0.5, 9, 40, 900) > projectedRadiusPx(0.5, 9, 40, 600));
  });

  it("tâm nhãn điện tích luôn ngoài hình chiếu cầu ở mọi cỡ cầu", () => {
    for (const radiusPx of [8, 16, 25, 46, 80, 150, 300]) {
      const offset = chargeSuperscriptOffsetPx(radiusPx);
      assert.ok(
        Math.hypot(offset.x, offset.y) > radiusPx,
        `radiusPx=${radiusPx}: tâm nhãn phải ngoài mép cầu`,
      );
      // Lệch chéo 45° lên-phải như dấu mũ.
      assert.ok(Math.abs(offset.x + offset.y) < 1e-9);
      assert.ok(offset.x > 0 && offset.y < 0);
    }
  });
});

/** 8 ion khối mạng 2×2×2 của cảnh muối/MgO (khoảng cách 1,06, tâm
 * khối lệch x +0,4, bán kính cation 0,50 / anion 0,52). */
function latticeIons(): { pos: [number, number, number]; radius: number }[] {
  const s = 1.06;
  const ions: { pos: [number, number, number]; radius: number }[] = [];
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++)
      for (let k = 0; k < 2; k++)
        ions.push({
          pos: [(i - 0.5) * s + 0.4, (j - 0.5) * s, (k - 0.5) * s],
          radius: (i + j + k) % 2 === 0 ? 0.5 : 0.52,
        });
  return ions;
}
