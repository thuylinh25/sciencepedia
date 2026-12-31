import index from "./reef-tiles.generated.json";

/**
 * Rạn san hô và đảo nhỏ Hoàng Sa, Trường Sa, cùng Côn Đảo và Lý Sơn, từ ảnh Sentinel-2, sinh bởi
 * `scripts/earth/build_reefs.py`. Bản ghép Landsat của NASA gần như trống ở đây.
 * Ô ảnh theo lưới GIBS, trong suốt ở biển sâu; chỉ có ô nào chứa rạn.
 */
export const REEF_TILES: ReadonlySet<string> = new Set(index);
export const REEF_LEVELS = { min: 7, max: 11 } as const;
/** Tây, nam, đông, bắc. */
export const REEF_BOUNDS = [106.4, 7.2, 116.86, 17.2] as const;

/**
 * Landsat ở Biển Đông mờ dần từ bờ ra khơi: bản ghép gồm từng cảnh chụp rời, ra
 * khơi là đứt thành cạnh thẳng và viền trắng. Độ đục của mặt nạ là phần Landsat bị
 * ẩn, về 0 ở mép khung nên không sinh đường cắt mới. Sinh bởi
 * `scripts/earth/build_sea_mask.py`; khung phải khớp BOUNDS ở đó.
 */
export const SEA_MASK_BOUNDS = [99, 3, 121, 20] as const;
/** `v` là mã nội dung: trình duyệt đệm tệp cả ngày, mặt nạ cũ ghép vào khung mới là che nhầm đất liền. */
export const SEA_MASK_URL = "/data/earth-explorer/sea-mask.webp?v=82aa838d";

/** Phần mặt nạ (điểm ảnh) phủ lên một ô, và chỗ đặt nó trong ô; null nếu không chạm. */
export function seaMaskWindow(
  tile: { west: number; south: number; east: number; north: number },
  mask: { width: number; height: number },
  tilePixels: number,
) {
  const [west, south, east, north] = SEA_MASK_BOUNDS;
  const left = Math.max(tile.west, west);
  const right = Math.min(tile.east, east);
  const top = Math.min(tile.north, north);
  const bottom = Math.max(tile.south, south);
  if (left >= right || bottom >= top) return null;
  const mx = mask.width / (east - west);
  const my = mask.height / (north - south);
  const tx = tilePixels / (tile.east - tile.west);
  const ty = tilePixels / (tile.north - tile.south);
  return {
    from: [(left - west) * mx, (north - top) * my, (right - left) * mx, (top - bottom) * my],
    to: [(left - tile.west) * tx, (tile.north - top) * ty, (right - left) * tx, (top - bottom) * ty],
  } as const;
}

export const reefTileKey = (level: number, x: number, y: number) => `${level}/${y}/${x}`;
export const REEF_URL = "/data/earth-explorer/reefs/{z}/{y}/{x}.webp";
