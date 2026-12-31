import type { TilingScheme } from "cesium";

import type { CesiumApi } from "./cesium-loader";

/**
 * NASA GIBS — ảnh và lớp quan trắc mở, không cần khoá API, có CORS.
 *
 * Dùng đầu EPSG:4326 chứ không phải 3857: Mercator cụt ở ±85°, để hở hai
 * cực — đúng chỗ băng biển cần xem nhất.
 */
export const GIBS_BASE = "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best";

/** Bộ ma trận ô của GIBS và cấp sâu nhất của mỗi bộ. */
export const GIBS_MATRIX = {
  "2km": 5,
  "1km": 6,
  "500m": 7,
  "250m": 8,
  "31.25m": 11,
} as const;
export type GibsMatrix = keyof typeof GIBS_MATRIX;

/** Ô cấp 0 của GIBS phủ 288°, không phải 180° như lưới địa lý thường. */
const LEVEL_ZERO_TILE_DEGREES = 288;
const TILE_PIXELS = 512;

export function gibsUrl(
  layer: string,
  matrix: GibsMatrix,
  format: "png" | "jpeg",
  date?: string,
): string {
  const time = date ? `${date}/` : "";
  return `${GIBS_BASE}/${layer}/default/${time}${matrix}/{z}/{y}/{x}.${format}`;
}

/** Số cột/hàng ô thật của GIBS ở mỗi cấp: lưới gốc góc trên-trái (-180, 90). */
export function gibsGrid(level: number): { size: number; x: number; y: number } {
  const size = LEVEL_ZERO_TILE_DEGREES / 2 ** level;
  return { size, x: Math.ceil(360 / size), y: Math.ceil(180 / size) };
}

/** Địa chỉ các ô phủ quanh một điểm ở một cấp (`half`: nửa bề rộng, độ). */
export function gibsTilesAround(template: string, level: number, lon: number, lat: number, half: number): string[] {
  const { size, x: nx, y: ny } = gibsGrid(level);
  const column = (value: number) => Math.max(0, Math.min(nx - 1, Math.floor((value + 180) / size)));
  const row = (value: number) => Math.max(0, Math.min(ny - 1, Math.floor((90 - value) / size)));
  const urls: string[] = [];
  for (let y = row(lat + half); y <= row(lat - half); y++) {
    for (let x = column(lon - half); x <= column(lon + half); x++) {
      urls.push(template.replace("{z}", `${level}`).replace("{y}", `${y}`).replace("{x}", `${x}`));
    }
  }
  return urls;
}

/** Lưới ô GIBS cho Cesium — cùng cách làm với ví dụ chính thức của NASA. */
export function createGibsTilingScheme(C: CesiumApi): TilingScheme {
  const geographic = new C.GeographicTilingScheme();
  const { toRadians, toDegrees } = C.Math;
  const scheme = {
    ellipsoid: geographic.ellipsoid,
    projection: geographic.projection,
    rectangle: geographic.rectangle,
    // Cấp 0 phủ 1,25 ô bề ngang; Cesium dùng đúng số này để tính độ phân
    // giải, làm tròn lên 2 thì nó chọn cấp thô hơn mức màn hình cần.
    getNumberOfXTilesAtLevel: (level: number) =>
      level === 0 ? 360 / LEVEL_ZERO_TILE_DEGREES : gibsGrid(level).x,
    getNumberOfYTilesAtLevel: (level: number) =>
      level === 0 ? 180 / LEVEL_ZERO_TILE_DEGREES : gibsGrid(level).y,
    rectangleToNativeRectangle: geographic.rectangleToNativeRectangle.bind(geographic),
    tileXYToNativeRectangle(x: number, y: number, level: number) {
      const r = scheme.tileXYToRectangle(x, y, level);
      return new C.Rectangle(
        toDegrees(r.west),
        toDegrees(r.south),
        toDegrees(r.east),
        toDegrees(r.north),
      );
    },
    tileXYToRectangle(
      x: number,
      y: number,
      level: number,
      result?: InstanceType<CesiumApi["Rectangle"]>,
    ) {
      const { size } = gibsGrid(level);
      const out = result ?? new C.Rectangle();
      out.west = toRadians(-180 + x * size);
      out.east = toRadians(-180 + (x + 1) * size);
      out.north = toRadians(90 - y * size);
      out.south = toRadians(90 - (y + 1) * size);
      return out;
    },
    positionToTileXY(
      position: InstanceType<CesiumApi["Cartographic"]>,
      level: number,
      result?: InstanceType<CesiumApi["Cartesian2"]>,
    ) {
      if (!C.Rectangle.contains(geographic.rectangle, position)) return undefined;
      const { size, x: nx, y: ny } = gibsGrid(level);
      const out = result ?? new C.Cartesian2();
      out.x = Math.min(nx - 1, Math.floor((toDegrees(position.longitude) + 180) / size));
      out.y = Math.min(ny - 1, Math.floor((90 - toDegrees(position.latitude)) / size));
      return out;
    },
  };
  return scheme as unknown as TilingScheme;
}

export const GIBS_TILE_PIXELS = TILE_PIXELS;

/**
 * Ngày mới nhất CÓ dữ liệu của một lớp, hỏi chính GIBS (DescribeDomains, vài
 * trăm byte). Không đoán "hôm qua": độ trễ mỗi lớp mỗi khác, và lớp đã ngừng
 * cập nhật thì đoán là nói sai.
 *
 * GIBS kê một ngày ngay khi có dải ảnh đầu tiên, nên lớp ghép dần trong ngày
 * phải hỏi tới `latestSettledDay` chứ không tới hôm nay — nếu không trang mở ra
 * một quả địa cầu gần như đen.
 */
export function parseLatestDate(xml: string): string | null {
  const domain = /<Domain>([^<]*)<\/Domain>/.exec(xml)?.[1];
  if (!domain) return null;
  const last = domain.split(",").pop()?.trim() ?? "";
  const [start, end] = last.split("/");
  const day = (end ?? start ?? "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

/** Ngày (UTC) gần nhất đã qua đủ `settleHours` giờ kể từ lúc bắt đầu. */
export function latestSettledDay(now: Date, settleHours = 0): string {
  return new Date(now.getTime() - settleHours * 3_600_000).toISOString().slice(0, 10);
}

export async function fetchLatestDate(
  layer: string,
  matrix: GibsMatrix,
  settleHours?: number,
  signal?: AbortSignal,
): Promise<string | null> {
  const now = new Date();
  const from = latestSettledDay(now, 200 * 24);
  const to = latestSettledDay(now, settleHours);
  const response = await fetch(
    `${GIBS_BASE}/1.0.0/${layer}/default/${matrix}/all/${from}--${to}.xml`,
    { signal },
  );
  if (!response.ok) return null;
  return parseLatestDate(await response.text());
}
