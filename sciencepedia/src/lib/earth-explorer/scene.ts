import type { FeedWindow, PlateLine, Quake, Volcano } from "./datasets";
import type { LayerId, Text } from "./layers";
import type { PlaceCategory } from "./places";

/**
 * Cảnh = mọi thứ đang hiện trên quả cầu, dưới dạng dữ liệu thuần. Sáu chế độ
 * và các bước hành trình đều chỉ là những cảnh khác nhau của cùng một engine;
 * nhờ vậy đổi chế độ không bao giờ dựng lại WebGL.
 */

export type ModeId = "explore" | "dynamic" | "climate" | "ocean" | "satellite" | "time";
export const MODES: ModeId[] = ["explore", "dynamic", "climate", "ocean", "satellite", "time"];

export type CompareId = "aral" | "arcticIce" | "cityLights";
export type VolcanoFilter = "off" | "all" | "since1900" | "since1964";
export type QuakeFilter = {
  source: "live" | "history";
  window: FeedWindow;
  minMag: number;
  from: number;
  to: number;
};

export type Scene = {
  layer: LayerId | null;
  /** null = ngày mới nhất mà nguồn có. */
  date: string | null;
  year: number | null;
  compare: CompareId | null;
  seafloor: boolean;
  exaggeration: number;
  plates: boolean;
  volcanoes: VolcanoFilter;
  quakes: QuakeFilter | null;
  region: RegionId;
  borders: boolean;
  /** Ngày/đêm theo vị trí Mặt Trời thật lúc này. */
  lighting: boolean;
  categories: PlaceCategory[];
  /** Chỉ đúng những địa điểm này (hành trình). */
  places: string[] | null;
};

export const BASE_SCENE: Scene = {
  layer: null,
  date: null,
  year: null,
  compare: null,
  seafloor: false,
  exaggeration: 1,
  plates: false,
  volcanoes: "off",
  quakes: null,
  region: "world",
  borders: false,
  lighting: false,
  categories: [],
  places: null,
};

/** Lớp mà mỗi chế độ cho chọn, theo thứ tự hiển thị. */
export const MODE_LAYERS: Partial<Record<ModeId, LayerId[]>> = {
  climate: ["sstAnomaly", "sst", "airTemperature", "precipitation"],
  ocean: ["currents", "sst"],
  satellite: ["trueColor", "landsat", "nightLights"],
  time: ["gistemp", "seaIce", "landCover"],
};

/** Lớp màu sáng phủ kín mặt cầu: ranh giới phải vẽ sẫm mới thấy. */
export const PALE_LAYERS: LayerId[] = ["gistemp", "airTemperature", "landCover"];

export const DEFAULT_SCENES: Record<ModeId, Scene> = {
  explore: {
    ...BASE_SCENE,
    lighting: true,
    categories: ["continent", "ocean", "mountain", "desert", "island", "landmark"],
  },
  dynamic: {
    ...BASE_SCENE,
    plates: true,
    volcanoes: "off",
    quakes: { source: "live", window: "week", minMag: 2.5, from: 1960, to: 2025 },
  },
  climate: { ...BASE_SCENE, borders: true, layer: "sstAnomaly" },
  ocean: { ...BASE_SCENE, seafloor: true, exaggeration: 12, categories: ["seafloor", "ocean"] },
  satellite: { ...BASE_SCENE, layer: "trueColor" },
  time: { ...BASE_SCENE, borders: true, layer: "gistemp", year: 2025 },
};

/* ------------------------------------------------- đáy biển */

export const SEAFLOOR_MAX_DEPTH = 11000;
/** Sâu → nông. Thang tuyến tính theo mét, chú giải vẽ từ chính mảng này. */
export const SEAFLOOR_RAMP = ["#1a0b3d", "#1d2f7a", "#1f5fa8", "#2f93c4", "#6cc5cf", "#b9e6cf", "#f2f3d3"];
export const EXAGGERATIONS = [1, 5, 12, 25];

/* ------------------------------------------------- vùng */

export type RegionId = "world" | "pacificRim" | "southeastAsia" | "japan" | "himalaya" | "mediterranean" | "westAmericas";

type Box = [west: number, south: number, east: number, north: number];
export const REGIONS: Record<
  RegionId,
  { name: Text; boxes: Box[] | null; view?: { lon: number; lat: number; range: number } }
> = {
  world: { name: { vi: "Toàn cầu", en: "Worldwide" }, boxes: null },
  southeastAsia: {
    name: { vi: "Đông Nam Á", en: "Southeast Asia" },
    boxes: [[92, -12, 142, 24]],
    view: { lon: 116, lat: 5, range: 6.5e6 },
  },
  pacificRim: {
    name: { vi: "Quanh Thái Bình Dương", en: "Pacific rim" },
    boxes: [[118, -60, 180, 62], [-180, 48, -150, 62], [-180, -60, -170, 0], [-150, 14, -88, 62], [-92, -58, -62, 14]],
    view: { lon: -170, lat: 5, range: 1.8e7 },
  },
  japan: {
    name: { vi: "Nhật Bản", en: "Japan" },
    boxes: [[127, 28, 149, 47]],
    view: { lon: 139, lat: 37, range: 3.2e6 },
  },
  himalaya: {
    name: { vi: "Himalaya – Tây Tạng", en: "Himalaya – Tibet" },
    boxes: [[70, 24, 100, 40]],
    view: { lon: 85, lat: 31, range: 4.2e6 },
  },
  mediterranean: {
    name: { vi: "Địa Trung Hải", en: "Mediterranean" },
    boxes: [[-10, 30, 45, 48]],
    view: { lon: 19, lat: 38, range: 5e6 },
  },
  westAmericas: {
    name: { vi: "Bờ tây châu Mỹ", en: "Western Americas" },
    boxes: [[-170, 48, -120, 65], [-130, 12, -95, 50], [-105, 5, -78, 22], [-84, -58, -62, 12]],
    view: { lon: -98, lat: 8, range: 1.5e7 },
  },
};

export function inRegion(region: RegionId, lon: number, lat: number): boolean {
  const { boxes } = REGIONS[region];
  return !boxes || boxes.some(([w, s, e, n]) => lon >= w && lon <= e && lat >= s && lat <= n);
}

/* ------------------------------------------------- sự kiện địa chất */

/** Ba lớp độ sâu quen dùng trong địa chấn học: nông, trung bình, sâu. */
export const DEPTH_BANDS = [
  { max: 70, color: "#fb923c", name: { vi: "Nông (dưới 70 km)", en: "Shallow (under 70 km)" } },
  { max: 300, color: "#facc15", name: { vi: "Trung bình (70–300 km)", en: "Intermediate (70–300 km)" } },
  { max: Infinity, color: "#67e8f9", name: { vi: "Sâu (trên 300 km)", en: "Deep (over 300 km)" } },
] as const;
const UNKNOWN_DEPTH_COLOR = "#cbd5e1";

export const quakeColor = (depth: number | null): string =>
  depth === null ? UNKNOWN_DEPTH_COLOR : (DEPTH_BANDS.find((b) => depth < b.max) ?? DEPTH_BANDS[2]).color;

/** Đường kính chấm tăng theo độ lớn; một bậc độ lớn ≈ 32 lần năng lượng. */
export const quakeSize = (mag: number): number => Math.max(3, Math.min(26, 2.2 * 1.42 ** (mag - 1.5)));

export const VOLCANO_COLOR = "#f472b6";

export function filterQuakes(quakes: Quake[], filter: QuakeFilter, region: RegionId): Quake[] {
  const from = Date.UTC(filter.from, 0, 1);
  const to = Date.UTC(filter.to + 1, 0, 1);
  return quakes.filter(
    (q) =>
      q.mag >= filter.minMag &&
      (filter.source === "live" || (q.time >= from && q.time < to)) &&
      inRegion(region, q.lon, q.lat),
  );
}

/** Mã "lần phun gần nhất" của NOAA: D1 = từ 1964, D2 = 1900–1963. */
export function filterVolcanoes(volcanoes: Volcano[], filter: VolcanoFilter, region: RegionId): Volcano[] {
  if (filter === "off") return [];
  return volcanoes.filter(
    (v) =>
      (filter === "all" || v.timeErupt === "D1" || (filter === "since1900" && v.timeErupt === "D2")) &&
      inRegion(region, v.lon, v.lat),
  );
}

export type PlateMotion = "apart" | "together" | "slide";
export const PLATE_STYLES: Record<PlateMotion, { color: string; name: Text }> = {
  together: { color: "#f87171", name: { vi: "Hội tụ — lao vào nhau", en: "Convergent — colliding" } },
  apart: { color: "#4ade80", name: { vi: "Phân kỳ — tách xa nhau", en: "Divergent — pulling apart" } },
  slide: { color: "#e2e8f0", name: { vi: "Trượt ngang qua nhau", en: "Transform — sliding past" } },
};
/** Bảy lớp của PB2002 (Bird 2003) gộp về ba kiểu chuyển động. */
export const plateMotion = (code: string): PlateMotion =>
  code === "SUB" || code === "OCB" || code === "CCB" ? "together" : code === "OSR" || code === "CRB" ? "apart" : "slide";
export const plateColor = (line: PlateLine): string => PLATE_STYLES[plateMotion(line.c)].color;

/* ------------------------------------------------- so sánh trước / sau */

export type CompareSide = { layer: string; matrix: "250m" | "500m" | "2km"; format: "png" | "jpeg"; date: string };
export const COMPARES: Record<
  CompareId,
  { name: Text; text: Text; before: CompareSide; after: CompareSide; view: { lon: number; lat: number; range: number }; layer: LayerId; source: { name: string; url: string } }
> = {
  aral: {
    name: { vi: "Biển Aral cạn dần", en: "The shrinking Aral Sea" },
    text: {
      vi: "Hai ảnh vệ tinh Terra chụp cùng ngày 20/8, cách nhau 24 năm. Nhánh phía đông gần như biến mất, để lại đáy hồ phủ muối.",
      en: "Two Terra satellite images taken on 20 August, 24 years apart. The eastern lobe has all but vanished, leaving a salt-covered lake bed.",
    },
    before: { layer: "MODIS_Terra_CorrectedReflectance_TrueColor", matrix: "250m", format: "jpeg", date: "2000-08-20" },
    after: { layer: "MODIS_Terra_CorrectedReflectance_TrueColor", matrix: "250m", format: "jpeg", date: "2024-08-20" },
    view: { lon: 59.7, lat: 45, range: 900_000 },
    layer: "modisTerra",
    source: { name: "NASA Earth Observatory", url: "https://science.nasa.gov/earth/earth-observatory/world-of-change/aral-sea/" },
  },
  arcticIce: {
    name: { vi: "Băng biển Bắc Cực", en: "Arctic sea ice" },
    text: {
      vi: "Mật độ băng biển ngày 15/9/2003 và 15/9/2024. Đây là hai ngày riêng lẻ: xu hướng dài hạn phải đọc trên cả chuỗi ở chế độ Dòng thời gian.",
      en: "Sea-ice concentration on 15 September 2003 and 15 September 2024. These are two single days: read the long-term trend over the full series in Through Time.",
    },
    before: { layer: "GHRSST_L4_MUR25_Sea_Ice_Concentration", matrix: "2km", format: "png", date: "2003-09-15" },
    after: { layer: "GHRSST_L4_MUR25_Sea_Ice_Concentration", matrix: "2km", format: "png", date: "2024-09-15" },
    view: { lon: -20, lat: 84, range: 8_000_000 },
    layer: "seaIce",
    source: { name: "NASA — Arctic Sea Ice Minimum", url: "https://science.nasa.gov/earth/explore/earth-indicators/arctic-sea-ice-minimum-extent/" },
  },
  cityLights: {
    name: { vi: "Ánh đèn Nam Á 2012 và 2016", en: "South Asia's lights, 2012 and 2016" },
    text: {
      vi: "Hai bản ghép ánh đèn ban đêm của vệ tinh Suomi NPP. Cách xử lý ảnh giữa hai bản có thể khác nhau, nên chỉ nên so hình dạng vùng sáng, không so độ sáng tuyệt đối.",
      en: "Two night-light composites from the Suomi NPP satellite. Processing may differ between them, so compare the shape of lit areas rather than absolute brightness.",
    },
    before: { layer: "VIIRS_Black_Marble", matrix: "500m", format: "png", date: "2012-01-01" },
    after: { layer: "VIIRS_Black_Marble", matrix: "500m", format: "png", date: "2016-01-01" },
    view: { lon: 80, lat: 24, range: 3_400_000 },
    layer: "nightLights",
    source: { name: "NASA Earth Observatory", url: "https://earthobservatory.nasa.gov/features/NightLights" },
  },
};

/* ------------------------------------------------- ngày */

/** Dịch một ngày ISO theo ngày hoặc theo tháng (giữ ngày 1). */
export function shiftDate(iso: string, step: "day" | "month", amount: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (step === "day") date.setUTCDate(date.getUTCDate() + amount);
  else date.setUTCMonth(date.getUTCMonth() + amount, 1);
  return date.toISOString().slice(0, 10);
}
export const clampDate = (iso: string, min: string, max: string): string => (iso < min ? min : iso > max ? max : iso);
