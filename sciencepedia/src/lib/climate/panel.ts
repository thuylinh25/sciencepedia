/**
 * Số liệu cho panel sân khấu theo chương — mọi con số TÍNH từ các chuỗi
 * đã đóng gói trong ./index, không viết tay con số nào.
 *
 * Trước 2026-12-08 panel sân khấu chỉ có MỘT khối số liệu chung
 * (HEADLINE_STATS) cho cả năm chương; chủ sở hữu duyệt đổi sang khối
 * riêng từng chương:
 *  - Chương 1 đọc theo năm đang chọn trên thanh thời gian (năm ngoài
 *    vùng phủ của một chuỗi → null, panel hiện "—" kèm vùng phủ, TUYỆT
 *    ĐỐI không ngoại suy hay thay thầm bằng năm khác);
 *  - Chương 2–5 là các giá trị tham chiếu cố định của từng chương.
 * Riêng mực biển và CO₂ theo kịch bản KHÔNG có trong dữ liệu đóng gói
 * (scenarios.json chỉ chứa nhiệt độ) nên panel Chương 4/5 không hiện
 * hai chỉ số đó — thiếu dữ liệu thì bỏ, không bịa.
 */
import {
  CO2_ANNUAL_FULL,
  FORK_YEAR,
  ICE_ARCTIC_SEPTEMBER,
  LAST_OBSERVED_YEAR,
  SEA_LEVEL_SERIES,
  TEMP_SERIES,
  co2At,
  scenarioAnchor,
  scenarioTempAt,
  seaLevelRiseSinceStart,
  tempVsPreIndustrial,
  type ScenarioKey,
  type YearValue,
} from "./index";

export type Coverage = { from: number; to: number };

const rangeOf = (s: YearValue[]): Coverage => ({
  from: s[0][0],
  to: s[s.length - 1][0],
});

export const TEMP_COVERAGE = rangeOf(TEMP_SERIES);
export const CO2_COVERAGE = rangeOf(CO2_ANNUAL_FULL);
export const SEA_LEVEL_COVERAGE = rangeOf(SEA_LEVEL_SERIES);
export const ICE_COVERAGE = rangeOf(ICE_ARCTIC_SEPTEMBER);

/* ---------------------------------------------------------- Chương 1: ảnh chụp theo năm */

export type YearSnapshot = {
  /** Độ ấm so với 1880–1900; sau năm rẽ nhánh chỉ có khi đã chọn kịch bản. */
  tempVsPI: number | null;
  /** Kịch bản đã sinh ra con số nhiệt độ (null = số quan trắc). */
  tempFromScenario: ScenarioKey | null;
  co2Ppm: number | null;
  /** Mực biển dâng tích luỹ kể từ năm đầu chuỗi vệ tinh (mm). */
  seaLevelRiseMm: number | null;
  /** Diện tích băng biển Bắc Cực tháng 9 (triệu km²). */
  iceSeptemberMkm2: number | null;
};

const iceByYear = new Map(ICE_ARCTIC_SEPTEMBER);

export function yearSnapshot(
  year: number,
  scenario: ScenarioKey | null,
): YearSnapshot {
  let tempVsPI: number | null = null;
  let tempFromScenario: ScenarioKey | null = null;
  if (year <= FORK_YEAR) {
    tempVsPI = tempVsPreIndustrial(year);
  } else if (scenario) {
    tempVsPI = scenarioTempAt(scenario, year);
    tempFromScenario = scenario;
  }
  return {
    tempVsPI,
    tempFromScenario,
    co2Ppm: co2At(year),
    seaLevelRiseMm: seaLevelRiseSinceStart(year),
    iceSeptemberMkm2: iceByYear.get(year) ?? null,
  };
}

/* ---------------------------------------------------------- xu hướng (hồi quy tuyến tính) */

/** Độ dốc hồi quy tuyến tính mỗi thập kỷ trên cửa sổ [from, to]; null nếu không đủ điểm. */
export function trendPerDecade(
  series: YearValue[],
  from: number,
  to: number,
): number | null {
  const pts = series.filter(([y]) => y >= from && y <= to);
  if (pts.length < 2) return null;
  const n = pts.length;
  const mx = pts.reduce((a, [x]) => a + x, 0) / n;
  const my = pts.reduce((a, [, y]) => a + y, 0) / n;
  const den = pts.reduce((a, [x]) => a + (x - mx) ** 2, 0);
  if (den === 0) return null;
  const slope =
    pts.reduce((a, [x, y]) => a + (x - mx) * (y - my), 0) / den;
  return slope * 10;
}

/* ---------------------------------------------------------- Chương 3: nhiệt độ */

/** Cửa sổ tính tốc độ ấm lên hiện đại — ghi rõ trong chú thích của thẻ. */
export const WARMING_RATE_WINDOW: Coverage = {
  from: 1970,
  to: LAST_OBSERVED_YEAR,
};
export const warmingRatePerDecade = trendPerDecade(
  TEMP_SERIES,
  WARMING_RATE_WINDOW.from,
  WARMING_RATE_WINDOW.to,
);

/** Năm nóng nhất của chuỗi GISTEMP, đổi sang mốc 1880–1900 như mọi số nhiệt của trang. */
export const warmestYear: { year: number; vsPreIndustrial: number | null } =
  (() => {
    let best = TEMP_SERIES[0];
    for (const p of TEMP_SERIES) if (p[1] > best[1]) best = p;
    return { year: best[0], vsPreIndustrial: tempVsPreIndustrial(best[0]) };
  })();

export const latestObservedTempVsPI = tempVsPreIndustrial(LAST_OBSERVED_YEAR);

/* ---------------------------------------------------------- Chương 2: tốc độ tăng CO₂ */

/** Cửa sổ 30 năm đầy đủ gần nhất của chuỗi Mauna Loa — ghi rõ trong chú thích của thẻ. */
export const CO2_GROWTH_WINDOW: Coverage = {
  from: CO2_COVERAGE.to - 29,
  to: CO2_COVERAGE.to,
};
const co2TrendPerDecade = trendPerDecade(
  CO2_ANNUAL_FULL,
  CO2_GROWTH_WINDOW.from,
  CO2_GROWTH_WINDOW.to,
);
export const co2GrowthPpmPerYear =
  co2TrendPerDecade === null ? null : co2TrendPerDecade / 10;

/* ---------------------------------------------------------- Chương 4/5: kịch bản (chỉ nhiệt độ) */

export const SCENARIO_PANEL = {
  ssp126: {
    at2050: scenarioAnchor("ssp126", 2050),
    at2100: scenarioAnchor("ssp126", 2100),
  },
  ssp585: {
    at2050: scenarioAnchor("ssp585", 2050),
    at2100: scenarioAnchor("ssp585", 2100),
  },
  gap2050: scenarioAnchor("ssp585", 2050) - scenarioAnchor("ssp126", 2050),
  gap2100: scenarioAnchor("ssp585", 2100) - scenarioAnchor("ssp126", 2100),
};
