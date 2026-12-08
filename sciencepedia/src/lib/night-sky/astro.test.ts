import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

import {
  asAstronomy,
  compassFor,
  equatorialAltAz,
  isMoonFaint,
  MOON_FAINT_ILLUMINATION,
  moonPhaseName,
  skyReport,
} from "./astro";

/**
 * Kiểm thử lớp thiên văn bằng CHÍNH tệp engine vendor mà trình duyệt sẽ
 * nạp — không mock: mock sẽ xanh cả khi ta gọi sai chữ ký thư viện, đúng
 * thứ lỗi mà lớp bọc này tồn tại để chặn. Mọi khẳng định đều là khoảng /
 * bất biến (không chốt phút chính xác): số thiên văn đúng vẫn phải nằm
 * trong khoảng, còn số bịa hay lệch múi giờ sẽ rơi ra ngoài.
 */
const require = createRequire(import.meta.url);
const engine = asAstronomy(
  require("../../../public/night-sky/astronomy.browser.js") as unknown,
);

const HA_NOI = { lat: 21.0285, lon: 105.8542 };
/** 19:00 giờ Hà Nội ngày 28/10/2026 — sau hoàng hôn, trăng gần tròn. */
const EVENING = new Date("2026-10-28T12:00:00Z");

test("buổi tối ở Hà Nội: Mặt Trời đã lặn sâu, trạng thái là đêm", () => {
  const report = skyReport(engine, HA_NOI.lat, HA_NOI.lon, EVENING);
  assert.ok(report.sun.altitudeDeg < -5, `alt=${report.sun.altitudeDeg}`);
  assert.equal(report.sun.state, "night");
  // Đã tối hẳn (dưới −18°) thì không còn "giờ tối hẳn" sắp tới nữa.
  assert.equal(report.sun.darkTime, null);
  assert.ok(report.sun.sunrise instanceof Date);
  assert.ok(report.sun.sunset instanceof Date);
});

test("Mặt Trăng gần tròn vào cuối tháng 10/2026", () => {
  const report = skyReport(engine, HA_NOI.lat, HA_NOI.lon, EVENING);
  assert.ok(
    report.moon.illumFraction >= 0.75 && report.moon.illumFraction <= 0.99,
    `illum=${report.moon.illumFraction}`,
  );
  assert.ok(report.moon.phaseAngleDeg >= 0 && report.moon.phaseAngleDeg < 360);
  assert.ok(report.moon.nextFullMoon instanceof Date);
  assert.ok(report.moon.nextNewMoon instanceof Date);
  assert.ok(report.moon.nextFullMoon > EVENING);
  assert.ok(report.moon.nextNewMoon > EVENING);
});

test("bảy hành tinh: độ cao/phương vị trong miền hợp lệ, giờ mọc lặn có kiểu đúng", () => {
  const report = skyReport(engine, HA_NOI.lat, HA_NOI.lon, EVENING);
  assert.equal(report.planets.length, 7);
  for (const planet of report.planets) {
    assert.ok(
      planet.altitudeDeg >= -90 && planet.altitudeDeg <= 90,
      `${planet.body} alt=${planet.altitudeDeg}`,
    );
    assert.ok(
      planet.azimuthDeg >= 0 && planet.azimuthDeg < 360,
      `${planet.body} az=${planet.azimuthDeg}`,
    );
    assert.ok(planet.rise === null || planet.rise instanceof Date, planet.body);
    assert.ok(planet.set === null || planet.set instanceof Date, planet.body);
    assert.ok(planet.compassVi.length > 0 && planet.compassEn.length > 0);
  }
});

test("la bàn tám hướng neo đúng bốn hướng chính", () => {
  assert.equal(compassFor(0).vi, "Bắc");
  assert.equal(compassFor(90).vi, "Đông");
  assert.equal(compassFor(180).en, "South");
  assert.equal(compassFor(270).vi, "Tây");
  assert.equal(compassFor(359).vi, "Bắc");
  assert.equal(compassFor(-45).en, "Northwest");
});

test("tám khoảng pha trăng neo đúng bốn mốc chính", () => {
  assert.equal(moonPhaseName(0).vi, "Trăng non");
  assert.equal(moonPhaseName(90).en, "First Quarter");
  assert.equal(moonPhaseName(180).vi, "Trăng tròn");
  assert.equal(moonPhaseName(270).en, "Last Quarter");
});

test("sao Bắc Cực nhìn từ Hà Nội cao xấp xỉ vĩ độ của người quan sát", () => {
  // Polaris ở gần thiên cực bắc: độ cao biểu kiến ≈ vĩ độ (21°) ± vài độ —
  // bất biến hình học, sai hệ toạ độ hay sai đơn vị RA là rơi ra ngoài ngay.
  const polaris = equatorialAltAz(engine, 2.5303, 89.2641, HA_NOI.lat, HA_NOI.lon, EVENING);
  assert.ok(
    polaris.altitudeDeg > 15 && polaris.altitudeDeg < 27,
    `alt=${polaris.altitudeDeg}`,
  );
});

/* --- Cấp sao + khoảng cách tính sống và báo cáo sao cố định --- */

import { bodyMagnitudeDistance, starReport } from "./astro";
import { SKY_CATALOG } from "./catalog";

/** Mốc kiểm chứng của TheSkyLive tại 03/12/2026 ~10:17 UTC — cấp sao và
    khoảng cách Trái Đất công bố cùng trang, cùng thời điểm. */
const CHECKPOINT = new Date("2026-12-03T10:17:00Z");

test("cấp sao + khoảng cách hành tinh khớp số liệu công bố 03/12/2026", () => {
  const cases = [
    { body: "Saturn", mag: 0.62, tol: 0.06, au: 8.9313 },
    { body: "Jupiter", mag: -2.21, tol: 0.05, au: 4.9958 },
    { body: "Venus", mag: -4.86, tol: 0.05, au: 0.443 },
    // Sao Hoả: engine và TheSkyLive vốn lệch nhau ~0,06 (hạng hiệu chỉnh
    // kinh độ trong công thức Mallama & Hilton) nên nới dung sai 0,10.
    { body: "Mars", mag: 0.38, tol: 0.1, au: 1.1563 },
  ] as const;
  for (const c of cases) {
    const got = bodyMagnitudeDistance(engine, c.body, CHECKPOINT);
    assert.ok(
      Math.abs(got.magnitude - c.mag) <= c.tol,
      `${c.body}: mag ${got.magnitude.toFixed(3)} vs công bố ${c.mag}`,
    );
    assert.ok(
      Math.abs(got.distanceAu - c.au) <= 0.01,
      `${c.body}: ${got.distanceAu.toFixed(4)} AU vs công bố ${c.au}`,
    );
  }
});

test("Mặt Trời và Trăng gần tròn: cấp sao trong khoảng quen thuộc", () => {
  const sun = bodyMagnitudeDistance(engine, "Sun", CHECKPOINT);
  assert.ok(sun.magnitude > -27.0 && sun.magnitude < -26.6);
  // Siêu trăng 24/12/2026 08:28 UTC — vài giờ sau tròn, cấp sao ~ −12,7.
  const moon = bodyMagnitudeDistance(engine, "Moon", new Date("2026-12-24T12:00:00Z"));
  assert.ok(moon.magnitude > -13.3 && moon.magnitude < -12.3);
  assert.ok(moon.distanceKm > 350_000 && moon.distanceKm < 410_000);
});

test("mọi sao trong danh mục đều có đủ dữ kiện tra cứu đã nạp", () => {
  const stars = SKY_CATALOG.filter((e) => e.type === "star");
  assert.equal(stars.length, 24);
  for (const s of stars) {
    assert.ok(s.designation, `${s.id}: thiếu designation`);
    assert.ok(s.designationShort, `${s.id}: thiếu designationShort`);
    assert.ok(s.catalogIds, `${s.id}: thiếu catalogIds`);
    assert.ok(s.distanceLy !== undefined && s.distanceLy > 0, `${s.id}: khoảng cách`);
    assert.ok(s.spectralType, `${s.id}: thiếu loại phổ`);
  }
});

test("starReport: Vega mọc/lặn bình thường, đỉnh cao ~72° ở Hà Nội", () => {
  const vega = starReport(engine, 18.6156, 38.7837, 25.04, HA_NOI.lat, HA_NOI.lon, EVENING);
  assert.ok(vega.rise instanceof Date);
  assert.ok(vega.set instanceof Date);
  assert.ok(vega.culmination !== null);
  // Đỉnh qua kinh tuyến ≈ 90° − |vĩ độ − xích vĩ| = 72,2° (±1,5 cho
  // tiến động + khúc xạ).
  assert.ok(Math.abs(vega.culmination.altitudeDeg - 72.2) < 1.5);
  // Toạ độ theo thời điểm chỉ lệch J2000 một khoảng tiến động nhỏ.
  assert.ok(Math.abs(vega.raHours - 18.6156) < 0.2);
  assert.ok(Math.abs(vega.decDeg - 38.7837) < 0.1);
});

test("starReport: Polaris quanh cực — không mọc, không lặn, cao ~ vĩ độ", () => {
  const polaris = starReport(engine, 2.5303, 89.2641, 446.5, HA_NOI.lat, HA_NOI.lon, EVENING);
  assert.equal(polaris.rise, null);
  assert.equal(polaris.set, null);
  assert.ok(Math.abs(polaris.altitudeDeg - HA_NOI.lat) < 2);
});

test("isMoonFaint: dưới 5% mặt sáng là mờ — quyết định của tour và panel", () => {
  // Ngưỡng dùng chung: tour không lấy Trăng mờ làm điểm dừng, panel
  // không hứa "nhìn rõ bằng mắt thường" cho Trăng mờ.
  assert.equal(MOON_FAINT_ILLUMINATION, 0.05);
  assert.equal(isMoonFaint(0.01), true); // trăng non QA 2026-12-08
  assert.equal(isMoonFaint(0.049), true);
  assert.equal(isMoonFaint(0.05), false);
  assert.equal(isMoonFaint(0.5), false);
  assert.equal(isMoonFaint(1), false);
});
