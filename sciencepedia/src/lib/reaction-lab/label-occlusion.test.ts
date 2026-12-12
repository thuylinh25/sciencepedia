import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  ionLabelVisibility,
  labelVisibility,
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

  // Nhãn điện tích neo lệch [0,48; 0,48] khỏi tâm ion nên ló được qua
  // khe giữa các cầu trước ngay cả khi ion của nó ở lớp sau — và chiếu
  // trùng lên nhãn điện tích của ion lớp trước. Điện tích phải ẩn theo
  // chính ion của nó: ở hướng nhà cả 4 ion lớp trước (gồm ion mạng phụ
  // — trước đây ion phụ không có nhãn điện tích nên Na lớp trước thiếu
  // dấu "+") hiện điện tích, 4 ion lớp sau ẩn cả ký hiệu lẫn điện tích.
  it("khối mạng 2×2×2: điện tích ẩn theo ion lớp sau, hiện ở lớp trước", () => {
    const s = 1.06;
    const ions: { pos: [number, number, number]; radius: number }[] = [];
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++)
        for (let k = 0; k < 2; k++)
          ions.push({
            pos: [(i - 0.5) * s + 0.4, (j - 0.5) * s, (k - 0.5) * s],
            radius: (i + j + k) % 2 === 0 ? 0.5 : 0.52,
          });
    const camera: [number, number, number] = [0.4, 0.85, 9];
    for (let idx = 0; idx < ions.length; idx++) {
      const ion = ions[idx];
      const anchor: [number, number, number] = [
        ion.pos[0] + 0.48,
        ion.pos[1] + 0.48,
        ion.pos[2],
      ];
      const occluders = ions
        .filter((_, other) => other !== idx)
        .map((o) => ({ center: o.pos, radius: o.radius }));
      const vis = ionLabelVisibility(camera, ion.pos, anchor, ion.radius, occluders);
      if (ion.pos[2] < 0) {
        assert.equal(vis.symbol, 0, `ion sau ${idx}: ký hiệu phải ẩn`);
        assert.equal(vis.charge, 0, `ion sau ${idx}: điện tích phải ẩn theo ion`);
      } else {
        assert.equal(vis.symbol, 1, `ion trước ${idx}: ký hiệu phải hiện`);
        assert.equal(vis.charge, 1, `ion trước ${idx}: điện tích phải hiện`);
      }
    }
  });

  // Nhìn ngang khối, điểm neo điện tích nằm sau chính cầu của ion đó:
  // neo lệch [0,48; 0,48] ló một phần qua mép cầu nên điện tích mờ
  // hẳn đi (không hiện trọn xuyên cầu như nhãn DOM không kiểm tra sâu).
  it("nhãn điện tích bị chính cầu của ion che mờ khi nhìn ngang", () => {
    const ion: [number, number, number] = [-0.13, 0.53, 0.53];
    const anchor: [number, number, number] = [ion[0] + 0.48, ion[1] + 0.48, ion[2]];
    const vis = ionLabelVisibility([-9, 0.85, 0.53], ion, anchor, 0.5, []);
    assert.ok(vis.charge > 0 && vis.charge < 0.5, `charge=${vis.charge}`);
  });
});
