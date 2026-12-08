import { test } from "node:test";
import assert from "node:assert/strict";

import {
  CO2_COVERAGE,
  CO2_GROWTH_WINDOW,
  ICE_COVERAGE,
  SCENARIO_PANEL,
  SEA_LEVEL_COVERAGE,
  WARMING_RATE_WINDOW,
  co2GrowthPpmPerYear,
  trendPerDecade,
  warmingRatePerDecade,
  warmestYear,
  yearSnapshot,
} from "./panel";
import { co2At, scenarioTempAt, tempVsPreIndustrial } from "./index";

/**
 * Panel sân khấu theo chương: khẳng định ở đây là các bất biến của dữ
 * liệu đóng gói (vùng phủ, tính đơn điệu của phép tra cứu, khoảng giá
 * trị của các xu hướng đã công bố) — đủ chặt để bắt số bịa/lệch chuỗi,
 * đủ lỏng để lần đóng gói dữ liệu kế tiếp không vỡ vì nhiễu làm tròn.
 */

const near = (a: number | null, b: number, eps = 0.01) =>
  a !== null && Math.abs(a - b) < eps;

test("vùng phủ của các chuỗi khớp dữ liệu đóng gói", () => {
  assert.deepEqual(CO2_COVERAGE, { from: 1959, to: 2025 });
  assert.deepEqual(SEA_LEVEL_COVERAGE, { from: 1993, to: 2024 });
  assert.equal(ICE_COVERAGE.from, 1979);
  assert.equal(CO2_GROWTH_WINDOW.to, CO2_COVERAGE.to);
  assert.equal(CO2_GROWTH_WINDOW.from, CO2_COVERAGE.to - 29);
  assert.equal(WARMING_RATE_WINDOW.from, 1970);
});

test("năm 1950: chỉ nhiệt độ có số, ba chuỗi còn lại phải null (panel hiện —)", () => {
  const s = yearSnapshot(1950, null);
  assert.ok(near(s.tempVsPI, tempVsPreIndustrial(1950) ?? NaN));
  assert.equal(s.tempFromScenario, null);
  assert.equal(s.co2Ppm, null); // Mauna Loa bắt đầu 1959
  assert.equal(s.seaLevelRiseMm, null); // vệ tinh bắt đầu 1993
  assert.equal(s.iceSeptemberMkm2, null); // băng vệ tinh bắt đầu 1979
});

test("năm 2020: cả bốn chỉ số đều có số và khớp phép tra cứu gốc", () => {
  const s = yearSnapshot(2020, null);
  assert.ok(near(s.co2Ppm, co2At(2020) ?? NaN));
  assert.ok(s.tempVsPI !== null && s.tempVsPI > 1);
  assert.ok(s.seaLevelRiseMm !== null && s.seaLevelRiseMm > 80);
  assert.ok(s.iceSeptemberMkm2 !== null && s.iceSeptemberMkm2 > 3);
});

test("mực biển tại năm đầu chuỗi (1993) dâng đúng 0 mm theo định nghĩa", () => {
  assert.equal(yearSnapshot(1993, null).seaLevelRiseMm, 0);
});

test("sau năm rẽ nhánh: không kịch bản → nhiệt độ null; có kịch bản → số của kịch bản đó", () => {
  const none = yearSnapshot(2100, null);
  assert.equal(none.tempVsPI, null);
  assert.equal(none.tempFromScenario, null);

  const ssp = yearSnapshot(2100, "ssp585");
  assert.equal(ssp.tempFromScenario, "ssp585");
  assert.ok(near(ssp.tempVsPI, scenarioTempAt("ssp585", 2100) ?? NaN));
  // CO₂/mực biển/băng không có chuỗi nào phủ tới 2100 — phải null, không ngoại suy.
  assert.equal(ssp.co2Ppm, null);
  assert.equal(ssp.seaLevelRiseMm, null);
  assert.equal(ssp.iceSeptemberMkm2, null);
});

test("trendPerDecade: đường thẳng hoàn hảo cho đúng độ dốc, thiếu điểm cho null", () => {
  const line: [number, number][] = [
    [2000, 0],
    [2010, 1],
    [2020, 2],
  ];
  assert.ok(near(trendPerDecade(line, 2000, 2020), 1, 1e-9));
  assert.equal(trendPerDecade(line, 2000, 2000), null);
  assert.equal(trendPerDecade([], 2000, 2020), null);
});

test("tốc độ ấm lên 1970→nay nằm trong khoảng GISTEMP đã công bố (~0,2 °C/thập kỷ)", () => {
  assert.ok(warmingRatePerDecade !== null);
  assert.ok(warmingRatePerDecade > 0.15 && warmingRatePerDecade < 0.25);
});

test("tốc độ tăng CO₂ 30 năm gần nhất dương và trong khoảng NOAA (~2 ppm/năm)", () => {
  assert.ok(co2GrowthPpmPerYear !== null);
  assert.ok(co2GrowthPpmPerYear > 1.5 && co2GrowthPpmPerYear < 3);
});

test("năm nóng nhất của chuỗi là 2024, ấm hơn năm quan trắc cuối (2025)", () => {
  assert.equal(warmestYear.year, 2024);
  assert.ok(warmestYear.vsPreIndustrial !== null);
  assert.ok(warmestYear.vsPreIndustrial > 1.4);
});

test("khoảng cách hai kịch bản: 2100 rộng hơn hẳn 2050", () => {
  assert.ok(near(SCENARIO_PANEL.gap2100, 2.6, 0.05));
  assert.ok(near(SCENARIO_PANEL.gap2050, 0.7, 0.05));
  assert.ok(SCENARIO_PANEL.ssp585.at2100 > SCENARIO_PANEL.ssp126.at2100);
});
