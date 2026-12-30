import type { CustomHeightmapTerrainProvider } from "cesium";

import { ASSET_BASE_URL } from "@/lib/asset";
import type { CesiumApi } from "./cesium-loader";
import mirrored from "./terrain-mirror.generated.json";

/**
 * Địa hình thật từ AWS Terrain Tiles (bộ "terrarium", Registry of Open Data):
 * SRTM/GMTED2010/3DEP… trên cạn, ETOPO1 dưới biển. Miễn phí, không khoá.
 *
 * Tile gốc ở lưới Mercator; ở đây lấy mẫu lại sang lưới địa lý để địa hình
 * phủ kín hai cực (ngoài ±85,05° giữ nguyên giá trị ở mép — chỉ có nghĩa là
 * không thủng, không phải số đo).
 */
/**
 * Hai địa chỉ của CÙNG một bucket. S3 chỉ nói HTTP/1.1, trình duyệt mở tối đa
 * 6 kết nối mỗi tên miền, mà mỗi ô mất cỡ một giây: chia đôi là nhanh gấp đôi.
 */
export const TERRAIN_SOURCE = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";
const TILE_HOSTS = [
  TERRAIN_SOURCE,
  "https://elevation-tiles-prod.s3.amazonaws.com/terrarium",
];
/** Bản chép trên R2 của ta (`scripts/mirror-terrain.ts`); dữ liệu gốc không đổi từ 2017. */
export const TERRAIN_KEY = "terrain/terrarium-v1";
const SIZE = 256;
export const MAX_ZOOM = 12;
const MAX_LAT = 85.0511;
const CACHE_LIMIT = 160;
const MAX_IN_FLIGHT = 20;

/** Công thức công bố của terrarium: (R × 256 + G + B / 256) − 32768 mét. */
export function decodeTerrarium(r: number, g: number, b: number): number {
  return r * 256 + g + b / 256 - 32768;
}

/** Toạ độ điểm ảnh toàn cầu (Mercator) của một điểm ở mức thu phóng z. */
export function mercatorPixel(lon: number, lat: number, z: number): [number, number] {
  const world = SIZE * 2 ** z;
  const phi = (Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) * Math.PI) / 180;
  const x = ((lon + 180) / 360) * world;
  const y = ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * world;
  return [Math.max(0, Math.min(world - 1, x)), Math.max(0, Math.min(world - 1, y))];
}

/** Nửa bề rộng vùng tải trước, tính theo cự ly camera. */
export const PREFETCH_SPAN = 0.35;

/** Cấp ô địa hình sâu nhất Cesium sẽ xin khi đứng cách điểm nhìn `range` mét. */
export function detailLevel(range: number, max: number): number {
  return Math.max(0, Math.min(max, Math.ceil(Math.log2(6.2e7 / range))));
}

/** Nơi lấy một ô, theo thứ tự thử: R2 nếu đã chép, rồi tới S3. */
export function terrainUrls(z: number, x: number, y: number, rects: number[][] = mirrored): string[] {
  const tile = `${z}/${x}/${y}.png`;
  // S3 chọn theo toạ độ chứ không luân phiên: một ô luôn ở một địa chỉ thì mới trúng đệm.
  const source = `${TILE_HOSTS[(x + y) % TILE_HOSTS.length]}/${tile}`;
  const copied = rects.some(([level, x0, x1, y0, y1]) => level === z && x >= x0 && x <= x1 && y >= y0 && y <= y1);
  return copied ? [`${ASSET_BASE_URL}/${TERRAIN_KEY}/${tile}`, source] : [source];
}

/** r2.dev có giới hạn tốc độ: bị từ chối thì lấy từ S3, không để thủng địa hình. */
async function fetchTile(z: number, x: number, y: number): Promise<Blob> {
  let failure: unknown;
  for (const url of terrainUrls(z, x, y)) {
    try {
      const response = await fetch(url);
      if (response.ok) return await response.blob();
      failure = new Error(`terrain ${url}: ${response.status}`);
    } catch (error) {
      failure = error;
    }
  }
  throw failure;
}

type Grid = Int16Array;

export class ElevationSource {
  private cache = new Map<string, Promise<Grid>>();
  private queue: (() => void)[] = [];
  private inFlight = 0;
  private closed = false;

  /** `onTile(ok)`: kết quả từng lượt tải, để trang biết khi máy chủ địa hình hỏng. */
  constructor(private onTile: (ok: boolean) => void = () => {}) {}

  private async slot<T>(job: () => Promise<T>): Promise<T> {
    if (this.inFlight >= MAX_IN_FLIGHT) {
      // Vào sau ra trước: khung nhìn mới nhất cần tile của nó trước.
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    if (this.closed) throw new Error("closed");
    this.inFlight += 1;
    try {
      return await job();
    } finally {
      this.inFlight -= 1;
      this.queue.pop()?.();
    }
  }

  private async fetchGrid(z: number, x: number, y: number): Promise<Grid> {
    return this.slot(async () => {
      const blob = await fetchTile(z, x, y);
      // Tắt mọi phép đổi màu: mỗi kênh là chữ số của độ cao, lệch 1 ở R là 256 m.
      const bitmap = await createImageBitmap(blob, {
        colorSpaceConversion: "none",
        premultiplyAlpha: "none",
      });
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = SIZE;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("2d context");
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      const { data } = context.getImageData(0, 0, SIZE, SIZE);
      const grid = new Int16Array(SIZE * SIZE);
      for (let i = 0; i < grid.length; i++) {
        grid[i] = Math.round(decodeTerrarium(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]));
      }
      return grid;
    });
  }

  private tile(z: number, x: number, y: number): Promise<Grid> {
    const key = `${z}/${x}/${y}`;
    let hit = this.cache.get(key);
    if (hit) {
      this.cache.delete(key);
    } else {
      hit = this.fetchGrid(z, x, y);
      hit.then(
        () => this.onTile(true),
        () => {
          this.cache.delete(key);
          if (!this.closed) this.onTile(false);
        },
      );
    }
    this.cache.set(key, hit);
    if (this.cache.size > CACHE_LIMIT) {
      const oldest = this.cache.keys().next().value;
      if (oldest) this.cache.delete(oldest);
    }
    return hit;
  }

  /** Tải trước các ô quanh điểm sắp bay tới; hỏng thì thôi, Cesium sẽ tự xin lại. */
  prefetch(lon: number, lat: number, range: number) {
    const deepest = detailLevel(range, MAX_ZOOM);
    const half = (range * PREFETCH_SPAN) / 111_000;
    for (let z = deepest; z > Math.max(0, deepest - 3); z--) {
      const last = 2 ** z - 1;
      const tile = (px: number) => Math.min(last, Math.floor(px / SIZE));
      const [x0, y0] = mercatorPixel(lon - half, lat + half, z).map(tile);
      const [x1, y1] = mercatorPixel(lon + half, lat - half, z).map(tile);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) this.tile(z, x, y).catch(() => {});
      }
    }
  }

  /** Độ cao (m) tại lưới width × height phủ hình chữ nhật (độ). Âm = dưới mực biển. */
  async sample(
    rect: { west: number; south: number; east: number; north: number },
    width: number,
    height: number,
    zoom: number,
  ): Promise<Float32Array> {
    const z = Math.max(0, Math.min(MAX_ZOOM, zoom));
    const limit = SIZE * 2 ** z - 1;
    const xs = new Float64Array(width);
    const ys = new Float64Array(height);
    for (let i = 0; i < width; i++) {
      const lon = rect.west + ((rect.east - rect.west) * i) / (width - 1);
      xs[i] = Math.max(0, Math.min(limit, mercatorPixel(lon, 0, z)[0] - 0.5));
    }
    for (let j = 0; j < height; j++) {
      const lat = rect.north - ((rect.north - rect.south) * j) / (height - 1);
      ys[j] = Math.max(0, Math.min(limit, mercatorPixel(0, lat, z)[1] - 0.5));
    }
    const x0 = Math.floor(xs[0] / SIZE);
    const x1 = Math.floor(Math.min(limit, xs[width - 1] + 1) / SIZE);
    const y0 = Math.floor(ys[0] / SIZE);
    const y1 = Math.floor(Math.min(limit, ys[height - 1] + 1) / SIZE);
    const columns = x1 - x0 + 1;
    const jobs: Promise<Grid>[] = [];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) jobs.push(this.tile(z, x, y));
    }
    const grids = await Promise.all(jobs);
    const at = (px: number, py: number) => {
      const tx = Math.floor(px / SIZE);
      const ty = Math.floor(py / SIZE);
      return grids[(ty - y0) * columns + (tx - x0)][(py % SIZE) * SIZE + (px % SIZE)];
    };
    const out = new Float32Array(width * height);
    for (let j = 0; j < height; j++) {
      const py = Math.floor(ys[j]);
      const fy = ys[j] - py;
      const py1 = Math.min(limit, py + 1);
      for (let i = 0; i < width; i++) {
        const px = Math.floor(xs[i]);
        const fx = xs[i] - px;
        const px1 = Math.min(limit, px + 1);
        out[j * width + i] =
          (at(px, py) * (1 - fx) + at(px1, py) * fx) * (1 - fy) +
          (at(px, py1) * (1 - fx) + at(px1, py1) * fx) * fy;
      }
    }
    return out;
  }

  /** Một điểm, cho ô đọc độ cao/độ sâu. */
  async at(lon: number, lat: number, zoom = 9): Promise<number> {
    const d = 1e-4;
    const [value] = await this.sample(
      { west: lon, east: lon + d, north: lat, south: lat - d },
      2,
      2,
      zoom,
    );
    return value;
  }

  close() {
    this.closed = true;
    this.cache.clear();
    for (const resume of this.queue.splice(0)) resume();
  }
}

/**
 * `seafloor = false` ép biển về 0 m: chế độ thường phải là mặt nước phẳng,
 * chỉ Khám phá đại dương mới "tháo nước" để lộ đáy biển.
 */
export function createTerrainProvider(
  C: CesiumApi,
  source: ElevationSource,
  options: { seafloor: boolean; samples: number },
): CustomHeightmapTerrainProvider {
  const tilingScheme = new C.GeographicTilingScheme();
  const { samples, seafloor } = options;
  const provider = new C.CustomHeightmapTerrainProvider({
    width: samples,
    height: samples,
    tilingScheme,
    callback: async (x: number, y: number, level: number) => {
      const r = tilingScheme.tileXYToRectangle(x, y, level);
      const rect = {
        west: C.Math.toDegrees(r.west),
        south: C.Math.toDegrees(r.south),
        east: C.Math.toDegrees(r.east),
        north: C.Math.toDegrees(r.north),
      };
      try {
        // Ô địa lý cấp L rộng 180/2^L độ; tile Mercator cấp L−1 rộng gấp bốn,
        // tức ~64 điểm ảnh cho mỗi ô — vừa khít lưới 33–65 mẫu.
        const heights = await source.sample(rect, samples, samples, level - 1);
        if (!seafloor) {
          for (let i = 0; i < heights.length; i++) if (heights[i] < 0) heights[i] = 0;
        }
        return heights;
      } catch (error) {
        // Ô gốc hỏng là cả quả cầu không hiện. Thà phẳng còn hơn trống;
        // ô sâu hơn thì để Cesium nội suy từ ô cha đã có.
        if (level <= 2) return new Float32Array(samples * samples);
        throw error;
      }
    },
  });
  // Nguồn địa hình phủ kín toàn cầu, nên luôn trả lời "có". Mặc định của Cesium
  // là "không biết", và khi không biết thì nó chỉ chia nhỏ một ô SAU KHI tải xong
  // địa hình của ô đó: mười cấp nối đuôi nhau, ảnh nét chờ 20–30 giây.
  provider.getTileDataAvailable = () => true;
  // Có người nghe thì Cesium không in lỗi tile lẻ ra console.
  provider.errorEvent.addEventListener(() => {});
  return provider;
}
