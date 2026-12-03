import { test } from "node:test";
import assert from "node:assert/strict";

import {
  altAzToRaDec,
  galacticToPanoramaUv,
  raDecToGalactic,
  stereoDirectionToPixel,
  stereoPixelToDirection,
  type StereoView,
} from "./photo-projection";

/**
 * Lớp ảnh thật đắp ảnh Ngân Hà lên đúng hướng engine đang vẽ — lệch
 * một dấu trong bất kỳ mắt xích nào là dải Ngân Hà nằm sai hẳn một
 * vùng trời mà mắt thường khó nhận ra ngay. Các ca ở đây chốt: vòng
 * tròn của phép chiếu lập thể (so với chính hàm thuận cổng từ
 * engine), hai ca đổi hệ chân trời → xích đạo tính tay được, và ba
 * mốc thiên hà độc lập (tâm thiên hà, LMC, cực thiên cầu bắc).
 */

/** LCG hạt giống cố định: "ngẫu nhiên" nhưng chạy lần nào cũng vậy. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Hiệu góc ngắn nhất giữa hai kinh độ/phương vị (độ), trị tuyệt đối. */
function angularDiff(a: number, b: number): number {
  return Math.abs(((a - b + 540) % 360) - 180);
}

test("stereo: vòng tròn hướng → điểm ảnh → hướng khớp trong 0,05°", () => {
  const rand = seededRandom(20261203);
  const views: StereoView[] = [
    { azOffDeg: 0, elOffDeg: 0, fovDeg: 30 },
    { azOffDeg: 137.5, elOffDeg: -15, fovDeg: 60 },
    { azOffDeg: 320, elOffDeg: 42, fovDeg: 11 },
    { azOffDeg: 75, elOffDeg: 85, fovDeg: 45 },
  ];
  const W = 1280;
  const H = 800;
  for (const view of views) {
    // Điểm đối cực của điểm tiếp xúc chiếu ra vô cực — tránh một
    // vành 25° quanh nó, phần còn lại của thiên cầu phải tròn trịa.
    const antiAz = view.azOffDeg;
    const antiAlt = -view.elOffDeg;
    let checked = 0;
    for (let i = 0; i < 400 && checked < 120; i++) {
      const az = rand() * 360;
      const alt = -20 + rand() * 110;
      const dAz = angularDiff(az, antiAz) * (Math.PI / 180);
      const cosDist =
        Math.sin((alt * Math.PI) / 180) * Math.sin((antiAlt * Math.PI) / 180) +
        Math.cos((alt * Math.PI) / 180) *
          Math.cos((antiAlt * Math.PI) / 180) *
          Math.cos(dAz);
      if (Math.acos(Math.min(1, Math.max(-1, cosDist))) < (25 * Math.PI) / 180)
        continue;
      const px = stereoDirectionToPixel(az, alt, W, H, view);
      const back = stereoPixelToDirection(px.x, px.y, W, H, view);
      assert.ok(
        angularDiff(back.azDeg, az) < 0.05,
        `az lệch: ${az} → ${back.azDeg} (view ${JSON.stringify(view)})`,
      );
      assert.ok(
        Math.abs(back.altDeg - alt) < 0.05,
        `alt lệch: ${alt} → ${back.altDeg} (view ${JSON.stringify(view)})`,
      );
      checked++;
    }
    assert.ok(checked >= 100, `quá ít mẫu hợp lệ: ${checked}`);
  }
});

test("stereo: điểm neo (tâm–đáy canvas) là hướng az_off + 180, el_off", () => {
  const view: StereoView = { azOffDeg: 40, elOffDeg: 12, fovDeg: 30 };
  const dir = stereoPixelToDirection(640, 800, 1280, 800, view);
  assert.ok(angularDiff(dir.azDeg, 220) < 1e-9);
  assert.ok(Math.abs(dir.altDeg - 12) < 1e-9);
  const px = stereoDirectionToPixel(220, 12, 1280, 800, view);
  assert.ok(Math.abs(px.x - 640) < 1e-6);
  assert.ok(Math.abs(px.y - 800) < 1e-6);
});

test("altAzToRaDec: sao xích đạo mọc đúng Đông có góc giờ −6h", () => {
  const lst = 3.25;
  const { raHours, decDeg } = altAzToRaDec(0, 90, lst, 21.02);
  assert.ok(Math.abs(decDeg) < 1e-9);
  assert.ok(Math.abs(raHours - (lst + 6)) < 1e-9);
});

test("altAzToRaDec: sao qua kinh tuyến trên ở phương Nam có góc giờ 0", () => {
  const lst = 18.5;
  const { raHours, decDeg } = altAzToRaDec(69, 180, lst, 21);
  assert.ok(Math.abs(decDeg) < 1e-9);
  assert.ok(Math.abs(raHours - lst) < 1e-9);
});

test("raDecToGalactic: tâm thiên hà về (0, 0)", () => {
  // Sgr A*: RA 17h45m40,04s, Dec −29°00′28″ (J2000).
  const raHours = 17 + 45 / 60 + 40.04 / 3600;
  const decDeg = -(29 + 0 / 60 + 28 / 3600);
  const { lDeg, bDeg } = raDecToGalactic(raHours, decDeg);
  assert.ok(angularDiff(lDeg, 0) < 0.2, `l = ${lDeg}`);
  assert.ok(Math.abs(bDeg) < 0.2, `b = ${bDeg}`);
});

test("raDecToGalactic: LMC về (280,5°, −32,9°)", () => {
  // Đám mây Magellan Lớn: RA 5h23m34s, Dec −69°45′ (J2000).
  const raHours = 5 + 23 / 60 + 34 / 3600;
  const { lDeg, bDeg } = raDecToGalactic(raHours, -69.75);
  assert.ok(Math.abs(lDeg - 280.5) < 0.5, `l = ${lDeg}`);
  assert.ok(Math.abs(bDeg - -32.9) < 0.5, `b = ${bDeg}`);
});

test("raDecToGalactic: cực thiên cầu bắc có b ≈ +27,13°", () => {
  const { bDeg } = raDecToGalactic(0, 90);
  assert.ok(Math.abs(bDeg - 27.13) < 0.3, `b = ${bDeg}`);
});

test("galacticToPanoramaUv: tâm ở giữa ảnh, cực bắc thiên hà ở mép trên", () => {
  assert.deepEqual(galacticToPanoramaUv(0, 0), { u: 0.5, v: 0.5 });
  // l tăng về phía trái của ảnh (quy ước nhìn từ trong thiên cầu ra):
  // l = 90° nằm ở u = 0,25; l = 270° vòng qua mép nối về u = 0,75.
  assert.ok(Math.abs(galacticToPanoramaUv(90, 0).u - 0.25) < 1e-12);
  assert.ok(Math.abs(galacticToPanoramaUv(270, 0).u - 0.75) < 1e-12);
  assert.ok(Math.abs(galacticToPanoramaUv(180, 0).u - 0) < 1e-12);
  assert.equal(galacticToPanoramaUv(0, 90).v, 1);
  assert.equal(galacticToPanoramaUv(0, -90).v, 0);
});
