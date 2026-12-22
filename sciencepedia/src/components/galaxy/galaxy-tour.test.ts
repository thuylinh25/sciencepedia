import assert from "node:assert/strict";
import test from "node:test";

import {
  DISK_RADIUS,
  SUN_ANGLE,
  SUN_RADIUS_UNITS,
  TOUR_STOPS,
  sunOrbitHeight,
} from "@/lib/galaxy-data";
import { DEFAULT_GALAXY_SETTINGS } from "./galaxy-settings";
import { TOUR_ARC_LIFT, tourCameraPosition } from "./galaxy-tour";

test("mặc định tắt Tinh vân & cụm sao mọi thiết bị", () => {
  assert.equal(DEFAULT_GALAXY_SETTINGS.showObjects, false);
});

test("camera 5 chặng chuyến bay đứng xa và cao trên đĩa", () => {
  assert.equal(TOUR_STOPS.length, 5);
  for (const stop of TOUR_STOPS) {
    const cam = tourCameraPosition(stop);
    const dist = Math.hypot(
      cam[0] - stop.target[0],
      cam[1] - stop.target[1],
      cam[2] - stop.target[2],
    );
    // Sàn khoảng cách/độ cao: chặng cũ 1,6/0,5 lao sát trong đĩa.
    assert.ok(dist >= 5, `${stop.id} khoảng cách ${dist}`);
    assert.ok(cam[1] >= 3, `${stop.id} độ cao camera ${cam[1]}`);
    // Góc nhìn xuống đủ dốc để thấy chủ thể + ngữ cảnh đĩa, không
    // trượt ngang xuyên mặt phẳng sao.
    const elevation = Math.atan2(
      cam[1] - stop.target[1],
      Math.hypot(cam[0] - stop.target[0], cam[2] - stop.target[2]),
    );
    assert.ok(
      elevation > Math.PI / 6,
      `${stop.id} góc nâng ${(elevation * 180) / Math.PI}°`,
    );
  }
});

test("chặng Hệ Mặt Trời và Orion ngắm đúng vị trí Mặt Trời trên quỹ đạo", () => {
  for (const id of ["solar-system", "orion-arm"]) {
    const stop = TOUR_STOPS.find((item) => item.id === id);
    assert.ok(stop);
    assert.ok(
      Math.abs(Math.hypot(stop.target[0], stop.target[2]) - SUN_RADIUS_UNITS) <
        1e-9,
    );
    assert.equal(stop.target[1], sunOrbitHeight(SUN_ANGLE));
    const cam = tourCameraPosition(stop);
    // Camera lùi ra ngoài bán kính Mặt Trời, vẫn trong tầm thấy đĩa.
    const camRadius = Math.hypot(cam[0], cam[2]);
    assert.ok(camRadius > SUN_RADIUS_UNITS);
    assert.ok(camRadius < DISK_RADIUS + 4);
  }
});

test("chặng tâm ngắm tâm và cung bay nâng trên đĩa", () => {
  for (const id of ["bulge", "sgr-a"]) {
    const stop = TOUR_STOPS.find((item) => item.id === id);
    assert.deepEqual(stop?.target, [0, 0, 0]);
  }
  assert.ok(TOUR_ARC_LIFT >= 2);
});
