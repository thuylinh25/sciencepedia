import index from "./reef-tiles.generated.json";

/**
 * Rạn san hô và đảo nhỏ Hoàng Sa, Trường Sa từ ảnh Sentinel-2, sinh bởi
 * `scripts/earth/build_reefs.py`. Bản ghép Landsat của NASA gần như trống ở đây.
 * Ô ảnh theo lưới GIBS, trong suốt ở biển sâu; chỉ có ô nào chứa rạn.
 */
export const REEF_TILES: ReadonlySet<string> = new Set(index);
export const REEF_LEVELS = { min: 7, max: 11 } as const;
/** Tây, nam, đông, bắc. */
export const REEF_BOUNDS = [111, 7.2, 116.86, 17.2] as const;

/**
 * Khoét Landsat khỏi vùng khơi Biển Đông: ở đó nó chỉ còn các mảng cảnh chụp lẻ
 * viền trắng giữa biển. Khung nằm giữa Việt Nam, Hải Nam, Palawan và Borneo,
 * không chạm đất liền hay đảo lớn nào.
 */
export const LANDSAT_CUTOUT = [109.7, 7.2, 116.8, 17.9] as const;

export const reefTileKey = (level: number, x: number, y: number) => `${level}/${y}/${x}`;
export const REEF_URL = "/data/earth-explorer/reefs/{z}/{y}/{x}.webp";
