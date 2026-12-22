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
import {
  TOUR_ARC_LIFT,
  tourCameraPosition,
  tourHomeRotation,
  tourStopMarker,
} from "./galaxy-tour";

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

test("mỗi chặng chuyến bay có nhãn chỉ đích riêng", () => {
  const markers = TOUR_STOPS.map((stop) => tourStopMarker(stop));
  for (const marker of markers) {
    assert.ok(marker.ringRadius > 0);
    assert.ok(marker.labelHeight > 1.6, "nhãn đích cao hơn nhãn Mặt Trời");
  }
  // Cùng điểm đích nhưng vòng khác nhau: Hệ Mặt Trời ôm chấm sao,
  // Nhánh Orion khoanh cả vùng nhánh; phình trung tâm ôm khối sao,
  // Sagittarius A* siết vào tâm.
  const byId = new Map(TOUR_STOPS.map((stop, i) => [stop.id, markers[i]]));
  assert.ok(
    (byId.get("orion-arm")?.ringRadius ?? 0) >
      (byId.get("solar-system")?.ringRadius ?? 0),
  );
  assert.ok(
    (byId.get("bulge")?.ringRadius ?? 0) >
      (byId.get("sgr-a")?.ringRadius ?? 0),
  );
  // Đĩa trượt về bội số 2π gần nhất, không quay ngược cả vòng tích luỹ.
  assert.equal(tourHomeRotation(0.4), 0);
  assert.equal(tourHomeRotation(Math.PI * 2 - 0.4), Math.PI * 2);
  assert.equal(tourHomeRotation(-Math.PI * 4 + 0.2), -Math.PI * 4);
});
