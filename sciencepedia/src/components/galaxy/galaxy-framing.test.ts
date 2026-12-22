import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";

import { DISK_RADIUS } from "@/lib/galaxy-data";
import {
  fitGalaxyFraming,
  GALAXY_COMPACT_DIRECTION,
  GALAXY_DEFAULT_DIRECTION,
  GALAXY_SIDE_DIRECTION,
  GALAXY_TOP_DIRECTION,
  galaxyOverlayBottomPx,
} from "./galaxy-framing";

/** Chiếu vành đĩa ở một khoảng cách, trả NDC cực trị. */
function rimExtents(
  direction: THREE.Vector3,
  distance: number,
  aspect: number,
) {
  const camera = new THREE.PerspectiveCamera(45, aspect, 0.05, 420);
  camera.position.copy(direction).normalize().multiplyScalar(distance);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const point = new THREE.Vector3();
  for (let i = 0; i < 72; i += 1) {
    const angle = (i / 72) * Math.PI * 2;
    for (const y of [0.35, -0.35]) {
      point
        .set(
          Math.cos(angle) * (DISK_RADIUS + 0.7),
          y,
          Math.sin(angle) * (DISK_RADIUS + 0.7),
        )
        .project(camera);
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    }
  }
  return { minX, maxX, minY, maxY };
}

const CASES = [
  { name: "desktop 1280×640", width: 1280, height: 640 },
  { name: "desktop 1920×900", width: 1920, height: 900 },
  { name: "mobile dọc 430×740", width: 430, height: 740 },
  { name: "mobile dọc 390×700", width: 390, height: 700 },
  { name: "mobile dọc 360×640", width: 360, height: 640 },
  // B11: hai đầu dải điện thoại dọc 320–430px — đĩa không được cắt
  // >40% như bản camera cố định trước kiểm toán delta.
  { name: "mobile dọc 320×568", width: 320, height: 568 },
] as const;

for (const { name, width, height } of CASES) {
  for (const [view, direction] of [
    ["mặc định", GALAXY_DEFAULT_DIRECTION],
    ["từ trên", GALAXY_TOP_DIRECTION],
    ["ngang", GALAXY_SIDE_DIRECTION],
  ] as const) {
    test(`đĩa vừa khung ${name}, góc ${view}, không chui dưới thanh điều khiển`, () => {
      const overlay = galaxyOverlayBottomPx(width);
      const framing = fitGalaxyFraming({
        direction,
        stageWidthPx: width,
        stageHeightPx: height,
        overlayBottomPx: overlay,
      });
      const raw = rimExtents(direction, framing.distance, width / height);
      const ext = {
        ...raw,
        minY: raw.minY + framing.shiftNdc,
        maxY: raw.maxY + framing.shiftNdc,
      };
      const yBottomLimit = -1 + 2 * (overlay / height);
      assert.ok(ext.minX >= -1, `minX=${ext.minX}`);
      assert.ok(ext.maxX <= 1, `maxX=${ext.maxX}`);
      assert.ok(ext.maxY <= 1, `maxY=${ext.maxY}`);
      // Khoảng cách vừa khung phải nằm trong maxDistance của
      // OrbitControls (90) — xa hơn thì người xem chạm trần zoom
      // ngay ở khung mở đầu.
      assert.ok(framing.distance <= 90, `distance=${framing.distance}`);
      assert.ok(
        ext.minY >= yBottomLimit,
        `mép dưới đĩa NDC y=${ext.minY} dưới giới hạn thanh điều khiển ${yBottomLimit}`,
      );
    });
  }
}

test("khoảng cách cũ 20,6 ở góc mặc định thật sự khuyết đĩa (lỗi Linh báo)", () => {
  const ext = rimExtents(GALAXY_DEFAULT_DIRECTION, 20.6, 1280 / 640);
  const yBottomLimit = -1 + 2 * (galaxyOverlayBottomPx(1280) / 640);
  assert.ok(
    ext.minY < yBottomLimit,
    `minY=${ext.minY} phải dưới ${yBottomLimit}`,
  );
});

test("khung càng hẹp hoặc thanh điều khiển càng cao thì camera càng lùi", () => {
  const wide = fitGalaxyFraming({
    direction: GALAXY_DEFAULT_DIRECTION,
    stageWidthPx: 1280,
    stageHeightPx: 640,
    overlayBottomPx: 88,
  }).distance;
  const narrow = fitGalaxyFraming({
    direction: GALAXY_DEFAULT_DIRECTION,
    stageWidthPx: 390,
    stageHeightPx: 700,
    overlayBottomPx: 148,
  }).distance;
  assert.ok(narrow > wide, `narrow=${narrow} wide=${wide}`);
  // Dịch tâm hình lên trên giúp đĩa vừa khung mà không phải lùi quá xa:
  // desktop mặc định phải gần hơn hẳn mức 34 đơn vị của cách không dịch.
  assert.ok(wide < 30, `wide=${wide}`);
});

test("mobile 390×724: góc compact đĩa đầy khung hơn góc desktop", () => {
  const before = fitGalaxyFraming({
    direction: GALAXY_DEFAULT_DIRECTION,
    stageWidthPx: 390,
    stageHeightPx: 724,
    overlayBottomPx: 148,
  });
  const after = fitGalaxyFraming({
    direction: GALAXY_COMPACT_DIRECTION,
    stageWidthPx: 390,
    stageHeightPx: 724,
    overlayBottomPx: galaxyOverlayBottomPx(390),
    margin: 0.015,
  });
  const heightShare = (direction: THREE.Vector3, distance: number) => {
    const ext = rimExtents(direction, distance, 390 / 724);
    return (ext.maxY - ext.minY) / 2;
  };
  assert.ok(
    heightShare(GALAXY_COMPACT_DIRECTION, after.distance) >
      heightShare(GALAXY_DEFAULT_DIRECTION, before.distance) + 0.08,
    "đĩa mobile phải cao hơn rõ rệt trong khung dọc",
  );
  const ext = rimExtents(GALAXY_COMPACT_DIRECTION, after.distance, 390 / 724);
  assert.ok(ext.minX >= -1 && ext.maxX <= 1, "vành đĩa không bị cắt ngang");
});

test("mobile: đĩa căn giữa dọc vùng trống, không dồn lên cao (Linh 21:12 22/12/2026)", () => {
  const overlay = galaxyOverlayBottomPx(390);
  const framing = fitGalaxyFraming({
    direction: GALAXY_COMPACT_DIRECTION,
    stageWidthPx: 390,
    stageHeightPx: 724,
    overlayBottomPx: overlay,
    margin: 0.015,
  });
  const ext = rimExtents(GALAXY_COMPACT_DIRECTION, framing.distance, 390 / 724);
  const centre = (ext.minY + ext.maxY) / 2 + framing.shiftNdc;
  const usableCentre = (0.985 + (-1 + 2 * (overlay / 724) + 0.015)) / 2;
  assert.ok(Math.abs(centre - usableCentre) < 0.02, `centre=${centre}`);
  assert.ok((ext.maxY - ext.minY) / 2 > 0.5, "đĩa lấp hơn nửa chiều cao khung");
});
