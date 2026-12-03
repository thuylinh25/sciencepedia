import { test } from "node:test";
import assert from "node:assert/strict";

import type {
  BodyName,
  BodyReport,
  MoonReport,
  SkyReport,
} from "./astro";
import { buildTourStops } from "./tour";

/**
 * Kiểm thử bộ dựng tour bằng báo cáo bầu trời TỰ DỰNG (vật thể thuần,
 * không qua engine): thứ cần chốt là logic chọn lọc — chỉ thiên thể
 * trên chân trời mới thành điểm dừng, thứ tự theo độ cao giảm dần sau
 * Mặt Trăng, và tour kết thúc ở thiên thể cuối cùng (trắc nghiệm cuối
 * tour đã bỏ 2026-12-03).
 */

function body(
  name: BodyName,
  altitudeDeg: number,
  azimuthDeg = 180,
  rise: Date | null = null,
): BodyReport {
  return {
    body: name,
    raHours: 0,
    decDeg: 0,
    altitudeDeg,
    azimuthDeg,
    compassVi: "Nam",
    compassEn: "South",
    rise,
    set: null,
    culmination: null,
  };
}

function reportWith(
  moonAlt: number,
  planetAlts: Partial<Record<BodyName, number>>,
  rises: Partial<Record<BodyName, Date | null>> = {},
  moonPhaseAngle = 170,
): SkyReport {
  const names: BodyName[] = [
    "Mercury",
    "Venus",
    "Mars",
    "Jupiter",
    "Saturn",
    "Uranus",
    "Neptune",
  ];
  const moon: MoonReport = {
    ...body("Moon", moonAlt, 120),
    body: "Moon",
    illumFraction: 0.95,
    phaseAngleDeg: moonPhaseAngle,
    phaseNameVi: "Trăng tròn",
    phaseNameEn: "Full Moon",
    nextFullMoon: null,
    nextNewMoon: null,
  };
  return {
    sun: {
      altitudeDeg: -20,
      azimuthDeg: 300,
      state: "night",
      sunrise: null,
      sunset: null,
      darkTime: null,
    },
    moon,
    planets: names.map((name) =>
      body(name, planetAlts[name] ?? -30, 200, rises[name] ?? null),
    ),
  };
}

test("tour: Mặt Trăng đứng đầu, hành tinh theo độ cao giảm dần, tối đa 4 điểm", () => {
  const report = reportWith(40, {
    Venus: 55,
    Jupiter: 30,
    Saturn: 20,
    Mars: 10,
    Mercury: 5,
  });
  const tour = buildTourStops(report);
  assert.equal(tour.enough, true);
  assert.deepEqual(tour.objectBodies, ["Moon", "Venus", "Jupiter", "Saturn"]);
  assert.equal(tour.stops[0].kind, "intro");
  assert.equal(tour.stops[tour.stops.length - 1].kind, "object");
  assert.equal(tour.stops.length, 1 + 4);
});

test("tour: Mặt Trăng dưới chân trời thì hành tinh cao nhất dẫn đầu", () => {
  const report = reportWith(-10, { Venus: 30, Mars: 12 });
  const tour = buildTourStops(report);
  assert.equal(tour.enough, true);
  assert.deepEqual(tour.objectBodies, ["Venus", "Mars"]);
});

test("tour: dưới 2 thiên thể trên trời thì không đủ chất liệu", () => {
  const one = buildTourStops(reportWith(-5, { Venus: 30 }));
  assert.equal(one.enough, false);
  assert.deepEqual(one.stops, []);
  const none = buildTourStops(reportWith(-5, {}));
  assert.equal(none.enough, false);
});
