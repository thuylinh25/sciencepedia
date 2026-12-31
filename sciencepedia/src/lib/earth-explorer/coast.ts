/**
 * Landsat ở Biển Đông mờ dần từ bờ ra khơi: bản ghép gồm từng cảnh chụp rời, ra
 * khơi là đứt thành cạnh thẳng và viền trắng. Độ đục của mặt nạ là phần Landsat bị
 * ẩn, về 0 ở mép khung nên không sinh đường cắt mới. Sinh bởi
 * `scripts/earth/build_sea_mask.py`; khung phải khớp BOUNDS ở đó.
 */
export const SEA_MASK_BOUNDS = [99, 3, 121, 23] as const;
/** `v` là mã nội dung: trình duyệt đệm tệp cả ngày, mặt nạ cũ ghép vào khung mới là che nhầm đất liền. */
export const SEA_MASK_URL = "/data/earth-explorer/sea-mask.webp?v=a58de5ec";

/** Phần mặt nạ (điểm ảnh) phủ lên một ô, và chỗ đặt nó trong ô; null nếu không chạm. */
export function seaMaskWindow(
  tile: CoastTile,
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

/** Màu biển của Blue Marble trên thềm lục địa Việt Nam, lớp nằm ngay dưới Landsat. */
const SHELF_SEA = [26, 71, 128] as const;
/** Đổi màu tắt dần trong khoảng này (độ) ở mép khung, để không sinh đường cắt. */
const LIFT_EDGE_DEGREES = 1.5;

const smoothstep = (value: number, low: number, high: number) => {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

/**
 * Ghép một ô Landsat ven biển vào nền, sửa thẳng trên `pixels` (RGBA, hàng đầu là phía bắc).
 *
 * Nước sâu của Landsat gần như đen, để nguyên là thành viền sẫm dọc bờ. Nhận nó bằng màu
 * (tối và ngả lam) rồi kéo về màu biển của nền; đất, cát, nước phù sa không đủ tối hoặc không
 * ngả lam nên giữ nguyên. Không khoét trong suốt: bên dưới là bờ 500 m nhoè của Blue Marble.
 * `hidden` là mặt nạ biển (RGBA, chỉ dùng kênh alpha): vừa làm mờ ra khơi, vừa cho biết chỗ nào
 * chắc chắn là biển để lấp mảng đen thiếu ảnh mà không đụng bóng núi.
 */
export function blendCoast(
  pixels: Uint8ClampedArray,
  hidden: Uint8ClampedArray,
  size: number,
  tile: CoastTile,
) {
  const [west, south, east, north] = SEA_MASK_BOUNDS;
  const inside = (toEdge: number) => smoothstep(toEdge, 0, LIFT_EDGE_DEGREES);
  const across = Array.from({ length: size }, (_, i) => {
    const lon = tile.west + ((i + 0.5) / size) * (tile.east - tile.west);
    return inside(Math.min(lon - west, east - lon));
  });
  for (let row = 0, at = 0; row < size; row++) {
    const lat = tile.north - ((row + 0.5) / size) * (tile.north - tile.south);
    const down = inside(Math.min(lat - south, north - lat));
    for (let col = 0; col < size; col++, at += 4) {
      const cover = hidden[at + 3];
      if (cover === 255) {
        pixels[at + 3] = 0;
        continue;
      }
      const edge = Math.min(down, across[col]);
      const red = pixels[at];
      const green = pixels[at + 1];
      const blue = pixels[at + 2];
      const luma = 0.3 * red + 0.59 * green + 0.11 * blue;
      if (edge > 0 && luma < 100) {
        const water = smoothstep(blue - green, -8, 4) * smoothstep(blue - red, 6, 22) * (1 - smoothstep(luma, 45, 100));
        const gap = (1 - smoothstep(luma, 14, 32)) * smoothstep(cover, 0, 12);
        const lift = Math.max(water, gap) * edge;
        pixels[at] = red + (SHELF_SEA[0] - red) * lift;
        pixels[at + 1] = green + (SHELF_SEA[1] - green) * lift;
        pixels[at + 2] = blue + (SHELF_SEA[2] - blue) * lift;
      }
      pixels[at + 3] = 255 - cover;
    }
  }
}

export type CoastTile = { west: number; south: number; east: number; north: number };
type Brush = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/**
 * Điểm ảnh đã ghép của một ô, hàng đầu là phía bắc. Chạy được cả trong worker lẫn luồng chính.
 * `flipped`: Cesium giải mã ImageBitmap lật ngược sẵn cho WebGL, phải dựng lại cho xuôi.
 */
export function composeCoast(
  brushes: readonly [Brush, Brush],
  image: ImageBitmap | HTMLImageElement,
  sea: { source: ImageBitmap | HTMLImageElement; width: number; height: number },
  tile: CoastTile,
  size: number,
  flipped: boolean,
): ImageData {
  const [ground, shade] = brushes;
  ground.setTransform(1, 0, 0, flipped ? -1 : 1, 0, flipped ? size : 0);
  ground.drawImage(image, 0, 0, size, size);
  shade.clearRect(0, 0, size, size);
  shade.imageSmoothingQuality = "high";
  const place = seaMaskWindow(tile, sea, size);
  if (place) shade.drawImage(sea.source, ...place.from, ...place.to);
  const pixels = ground.getImageData(0, 0, size, size);
  blendCoast(pixels.data, shade.getImageData(0, 0, size, size).data, size, tile);
  return pixels;
}
