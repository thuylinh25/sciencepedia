/**
 * Dữ liệu khí hậu cho trải nghiệm `/earth-climate` — mọi con số đều từ các
 * tệp do chính nhà phát hành công bố, tải về và đóng gói bằng
 * `scripts/climate/build_data.py` (xem `data/meta.json` cho nguồn, giấy
 * phép và ngày tải). Không một con số nào trong thư mục này viết tay:
 * số liệu tiêu đề ở cuối tệp cũng TÍNH từ các chuỗi đã đóng gói.
 */
import temperatureJson from "./data/temperature.json";
import co2Json from "./data/co2.json";
import seaLevelJson from "./data/sea-level.json";
import seaIceJson from "./data/sea-ice.json";
import scenariosJson from "./data/scenarios.json";
import metaJson from "./data/meta.json";

export type YearValue = [number, number];

export const FIRST_YEAR = 1880;
export const FINAL_YEAR = 2100;
/** Năm quan trắc cuối cùng trong GISTEMP — điểm rẽ nhánh kịch bản. */
export const FORK_YEAR = 2025;

/* ---------------------------------------------------------- nhiệt độ */

export const TEMP_BASELINE = temperatureJson.baseline; // "1951-1980"
export const TEMP_SERIES: YearValue[] = temperatureJson.series as YearValue[];
const tempByYear = new Map(TEMP_SERIES);
/** Trung bình 1880–1900 của chính chuỗi GISTEMP (so với 1951–1980). */
export const PRE_INDUSTRIAL_OFFSET = temperatureJson.preIndustrialProxy
  .meanVsBaseline as number;
export const LAST_OBSERVED_YEAR = TEMP_SERIES[TEMP_SERIES.length - 1][0];

export function tempAnomalyAt(year: number): number | null {
  return tempByYear.get(year) ?? null;
}

/** Độ ấm so với trung bình 1880–1900 của chính chuỗi (mốc "tiền công nghiệp" gần nhất mà GISTEMP tự chứa). */
export function tempVsPreIndustrial(year: number): number | null {
  const v = tempAnomalyAt(year);
  return v === null ? null : v - PRE_INDUSTRIAL_OFFSET;
}

/* ---------------------------------------------------------- CO₂ */

export const CO2_MONTHLY: YearValue[] = co2Json.monthly as YearValue[];
/** [năm, trung bình năm (ppm), số tháng có dữ liệu] */
export const CO2_ANNUAL: [number, number, number][] =
  co2Json.annual as [number, number, number][];
/** Chỉ các năm đủ 12 tháng mới được gọi là "trung bình năm" — năm đang
 *  dở (mới có vài tháng) bị loại khỏi biểu đồ và tra cứu, vì trung bình
 *  một phần năm lệch hẳn theo mùa CO₂. */
export const CO2_ANNUAL_FULL: [number, number][] = CO2_ANNUAL.filter(
  ([, , months]) => months === 12,
).map(([y, v]) => [y, v]);
const co2ByYear = new Map(CO2_ANNUAL_FULL);

export function co2At(year: number): number | null {
  return co2ByYear.get(year) ?? null;
}

/** Năm đầy đủ (12 tháng) gần nhất — năm dùng cho số liệu tiêu đề. */
export const CO2_LATEST_FULL_YEAR = [...CO2_ANNUAL]
  .reverse()
  .find(([, , months]) => months === 12) ?? CO2_ANNUAL[CO2_ANNUAL.length - 1];

/* ---------------------------------------------------------- mực biển */

export const SEA_LEVEL_SERIES: YearValue[] =
  seaLevelJson.annual as YearValue[];
const seaLevelByYear = new Map(SEA_LEVEL_SERIES);

export function seaLevelAt(year: number): number | null {
  return seaLevelByYear.get(year) ?? null;
}

/** Mực biển tích luỹ kể từ năm đầu của chuỗi vệ tinh (1993), theo chính chuỗi. */
export function seaLevelRiseSinceStart(year: number): number | null {
  const v = seaLevelAt(year);
  const first = SEA_LEVEL_SERIES[0];
  return v === null ? null : v - first[1];
}

/* ---------------------------------------------------------- băng biển */

type IceMonths = Record<string, YearValue[]>;
const iceNorth = seaIceJson.north as unknown as IceMonths;
const iceSouth = seaIceJson.south as unknown as IceMonths;

export function iceMonthSeries(
  pole: "north" | "south",
  month: number,
): YearValue[] {
  return (pole === "north" ? iceNorth : iceSouth)[String(month)] ?? [];
}

function annualMean(months: IceMonths): YearValue[] {
  const byYear = new Map<number, number[]>();
  for (const rows of Object.values(months)) {
    for (const [y, v] of rows) {
      const arr = byYear.get(y) ?? [];
      arr.push(v);
      byYear.set(y, arr);
    }
  }
  return [...byYear.entries()]
    .filter(([, v]) => v.length >= 12)
    .map(([y, v]) => [y, v.reduce((a, b) => a + b, 0) / v.length] as YearValue)
    .sort((a, b) => a[0] - b[0]);
}

export const ICE_ARCTIC_SEPTEMBER = iceMonthSeries("north", 9);
export const ICE_ARCTIC_ANNUAL = annualMean(iceNorth);
export const ICE_ANTARCTIC_ANNUAL = annualMean(iceSouth);
export const ICE_FIRST_YEAR = ICE_ARCTIC_SEPTEMBER[0][0];

/* ---------------------------------------------------------- kịch bản */

export type ScenarioKey = "ssp126" | "ssp585";
export const SCENARIO_KEYS: ScenarioKey[] = ["ssp126", "ssp585"];

type ScenarioBundle = {
  anchor2050: number;
  anchor2100: number;
  path: YearValue[];
};
const scenarioBundles = scenariosJson as unknown as {
  ssp126: ScenarioBundle;
  ssp585: ScenarioBundle;
};

export function scenarioPath(key: ScenarioKey): YearValue[] {
  return scenarioBundles[key].path;
}
export function scenarioAnchor(key: ScenarioKey, year: 2050 | 2100): number {
  return year === 2050
    ? scenarioBundles[key].anchor2050
    : scenarioBundles[key].anchor2100;
}
export function scenarioTempAt(key: ScenarioKey, year: number): number | null {
  const path = scenarioBundles[key].path;
  const hit = path.find(([y]) => y === year);
  return hit ? hit[1] : null;
}

/** Chuỗi đã quan trắc đổi sang mốc 1880–1900, để vẽ cùng đồ thị với đường kịch bản (Chương 4). */
export const TEMP_VS_PI_SERIES: YearValue[] = TEMP_SERIES.map(([y, v]) => [
  y,
  Math.round((v - PRE_INDUSTRIAL_OFFSET) * 100) / 100,
]);

/** Nhiệt độ "hiện tại" theo đồng hồ: quan trắc tới FORK_YEAR, sau đó theo kịch bản đã chọn (mốc 1880–1900). */
export function clockTempVsPI(
  year: number,
  scenario: ScenarioKey | null,
): number | null {
  if (year <= FORK_YEAR) return tempVsPreIndustrial(year);
  return scenario ? scenarioTempAt(scenario, year) : null;
}

/* ---------------------------------------------------------- nguồn dữ liệu */

export type ClimateDataset = {
  id: string;
  name: string;
  publisher: string;
  period: string;
  licence: string;
  url: string;
  note: string;
};
export const CLIMATE_DATASETS: ClimateDataset[] = (
  metaJson as { datasets: ClimateDataset[] }
).datasets;
export const CLIMATE_DATA_GENERATED_AT = (metaJson as { generatedAt: string })
  .generatedAt;

/* ---------------------------------------------------------- số liệu tiêu đề (tính, không viết tay) */

function meanOfYears(
  series: YearValue[],
  from: number,
  to: number,
): number | null {
  const vals = series.filter(([y]) => y >= from && y <= to).map(([, v]) => v);
  if (vals.length === 0) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

/** Ấm lên: trung bình 10 năm quan trắc cuối trừ trung bình 1880–1900, cùng một chuỗi GISTEMP. */
const warmingRecent = meanOfYears(
  TEMP_SERIES,
  LAST_OBSERVED_YEAR - 9,
  LAST_OBSERVED_YEAR,
);
const warmingBase = meanOfYears(TEMP_SERIES, 1880, 1900);

export const HEADLINE_STATS = {
  warming:
    warmingRecent !== null && warmingBase !== null
      ? warmingRecent - warmingBase
      : null,
  warmingFromYear: LAST_OBSERVED_YEAR - 9,
  warmingToYear: LAST_OBSERVED_YEAR,
  co2Year: CO2_LATEST_FULL_YEAR[0],
  co2Ppm: CO2_LATEST_FULL_YEAR[1],
  seaLevelRise: seaLevelRiseSinceStart(
    SEA_LEVEL_SERIES[SEA_LEVEL_SERIES.length - 1][0],
  ),
  seaLevelFromYear: SEA_LEVEL_SERIES[0][0],
  seaLevelToYear: SEA_LEVEL_SERIES[SEA_LEVEL_SERIES.length - 1][0],
  /** Xu hướng băng tháng 9 Bắc Cực, %/thập kỷ so với trung bình 1981–2010 — đúng phép tính NSIDC công bố. */
  arcticSeptemberTrendPctPerDecade: (() => {
    const sep = ICE_ARCTIC_SEPTEMBER;
    const n = sep.length;
    const mx = sep.reduce((a, [x]) => a + x, 0) / n;
    const my = sep.reduce((a, [, y]) => a + y, 0) / n;
    const slope =
      sep.reduce((a, [x, y]) => a + (x - mx) * (y - my), 0) /
      sep.reduce((a, [x]) => a + (x - mx) ** 2, 0);
    const ref = meanOfYears(sep, 1981, 2010);
    return ref ? (slope * 10 * 100) / ref : null;
  })(),
};
