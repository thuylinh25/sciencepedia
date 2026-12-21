import * as THREE from "three";

import { DISK_RADIUS, GALAXY_FEATURES, LABEL_HEIGHT } from "@/lib/galaxy-data";

/**
 * Toán khung hình cảnh Ngân Hà: khoảng cách camera + độ dịch tâm hình
 * để TOÀN BỘ đĩa nằm trong vùng sân khấu nhìn thấy, không bị cắt mép
 * dưới hay chui xuống dưới thanh điều khiển nổi.
 *
 * Linh báo 2026-12-15: mô hình khuyết bên dưới ở góc mặc định. Nguyên
 * nhân đo được: camera cũ cố định ở [0, 13, 16] (cách tâm 20,6 đơn vị,
 * fov 45°) trong khi đĩa bán kính 10,5 — mép đĩa phía gần camera bị
 * phóng đại theo phối cảnh (NDC y tới −1,31) và tràn khỏi khung, đúng
 * chỗ thanh điều khiển che. Góc "Nhìn từ trên" ở 21 đơn vị cũng cắt
 * đĩa theo chiều dọc ở khung không đủ rộng.
 *
 * Hai đòn bẩy, không dùng hằng số zoom ma thuật:
 *
 * 1. Lùi camera tới khoảng cách nhỏ nhất mà hình chiếu của vành đĩa
 *    (cộng bề dày và neo nhãn) vừa khung an toàn — khung đã trừ thanh
 *    điều khiển ở đáy và một lề quanh mép. Tìm bằng chia đôi trên các
 *    điểm mẫu đã chiếu thật, vì tính đơn điệu: càng lùi, hình càng co.
 * 2. Dịch tâm hình lên trên bằng view offset của camera. Đĩa nghiêng
 *    chiếu ra hình elip lệch: mép gần tràn xuống nhiều hơn mép xa tràn
 *    lên, nên giữ tâm thiên hà ở giữa màn hình là lãng phí nửa khung
 *    trên và vẫn khuyết dưới. Dịch lên đúng phần lệch đó thì đĩa vừa
 *    khung ở khoảng cách gần hơn hẳn (desktop 1280×640: ~25 thay vì
 *    ~34 đơn vị) mà không đổi tâm quay của OrbitControls.
 */

/** Lề an toàn quanh đĩa, theo phân số nửa khung (0,04 = 4% mỗi phía). */
export const GALAXY_FIT_MARGIN = 0.04;

/** Bán kính lấy mẫu: mép đĩa cộng quầng sáng/nhãn nhánh ở rìa. */
const SAMPLE_RADIUS = DISK_RADIUS + 0.7;
/** Nửa bề dày đĩa khi lấy mẫu vành — đĩa có chiều dày thật, không phẳng. */
const SAMPLE_HALF_THICKNESS = 0.35;

function samplePoints(): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  const rimSteps = 72;
  for (let i = 0; i < rimSteps; i += 1) {
    const angle = (i / rimSteps) * Math.PI * 2;
    const x = Math.cos(angle) * SAMPLE_RADIUS;
    const z = Math.sin(angle) * SAMPLE_RADIUS;
    points.push(new THREE.Vector3(x, SAMPLE_HALF_THICKNESS, z));
    points.push(new THREE.Vector3(x, -SAMPLE_HALF_THICKNESS, z));
  }
  // Neo nhãn các mốc: nhãn Mặt Trời treo cao nhất nên phải vào khung cùng đĩa.
  for (const feature of GALAXY_FEATURES) {
    const height =
      feature.id === "core" ? 0.9 : feature.id === "sun" ? LABEL_HEIGHT : 0.35;
    points.push(
      new THREE.Vector3(
        Math.cos(feature.angle) * feature.radius,
        height,
        Math.sin(feature.angle) * feature.radius,
      ),
    );
  }
  return points;
}

const SAMPLES = samplePoints();

export type GalaxyFraming = {
  /** Khoảng cách từ tâm thiên hà tới camera, đơn vị cảnh. */
  distance: number;
  /**
   * Độ dịch tâm hình lên trên, theo NDC (0,3 = tâm thiên hà hiện ở
   * cao hơn giữa màn hình 15% chiều cao khung). Áp bằng
   * `camera.setViewOffset(w, h, 0, shiftNdc * h / 2, w, h)`.
   */
  shiftNdc: number;
};

export type GalaxyFitOptions = {
  /** Hướng từ tâm thiên hà tới camera (không cần chuẩn hoá). */
  direction: THREE.Vector3;
  /** Bề ngang sân khấu, px. */
  stageWidthPx: number;
  /** Chiều cao sân khấu, px. */
  stageHeightPx: number;
  /** Chiều cao thanh điều khiển nổi ở đáy, px. */
  overlayBottomPx: number;
  fovDeg?: number;
  /** Lề quanh đĩa; mobile dùng lề nhỏ hơn để mô hình đầy khung dọc. */
  margin?: number;
};

/**
 * Khung hình nhỏ nhất chứa trọn đĩa trong vùng nhìn thấy phía trên
 * thanh điều khiển, với lề GALAXY_FIT_MARGIN quanh mép.
 */
export function fitGalaxyFraming({
  direction,
  stageWidthPx,
  stageHeightPx,
  overlayBottomPx,
  fovDeg = 45,
  margin = GALAXY_FIT_MARGIN,
}: GalaxyFitOptions): GalaxyFraming {
  const dir = direction.clone().normalize();
  const aspect = stageWidthPx / stageHeightPx;
  const overlayFraction = overlayBottomPx / stageHeightPx;
  const xLimit = 1 - margin;
  const yTop = 1 - margin;
  const yBottom = -1 + 2 * overlayFraction + margin;
  const ySpan = yTop - yBottom;
  const yCentre = (yTop + yBottom) / 2;

  const camera = new THREE.PerspectiveCamera(fovDeg, aspect, 0.05, 420);
  const projected = new THREE.Vector3();

  /** Hình chiếu cực trị của các điểm mẫu ở một khoảng cách, chưa dịch tâm. */
  const extents = (distance: number) => {
    camera.position.copy(dir).multiplyScalar(distance);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const point of SAMPLES) {
      projected.copy(point).project(camera);
      minX = Math.min(minX, projected.x);
      maxX = Math.max(maxX, projected.x);
      minY = Math.min(minY, projected.y);
      maxY = Math.max(maxY, projected.y);
    }
    return { minX, maxX, minY, maxY };
  };

  const fits = (distance: number): boolean => {
    const ext = extents(distance);
    return (
      ext.minX >= -xLimit &&
      ext.maxX <= xLimit &&
      ext.maxY - ext.minY <= ySpan
    );
  };

  // Chia đôi trên khoảng chắc chắn chứa nghiệm: 12 đơn vị là trong đĩa,
  // 90 đơn vị thì đĩa co thành chấm ở mọi tỉ lệ khung thực tế.
  let low = 12;
  let high = 90;
  for (let i = 0; i < 28; i += 1) {
    const mid = (low + high) / 2;
    if (fits(mid)) high = mid;
    else low = mid;
  }

  const ext = extents(high);
  return {
    distance: high,
    shiftNdc: yCentre - (ext.minY + ext.maxY) / 2,
  };
}

/** Hướng camera góc mặc định (Tự do lúc mở): nghiêng ~39° trên mặt đĩa. */
export const GALAXY_DEFAULT_DIRECTION = new THREE.Vector3(0, 13, 16);
/**
 * Hướng mặc định mobile (Linh 2026-12-21): dốc hơn (~65°) để đĩa
 * elip cao hơn trong khung dọc — ở góc desktop đĩa chỉ chiếm ~32%
 * chiều cao sân khấu 390×724 và khoảng đen dưới rất lớn; góc này
 * nâng lên ~46% mà vành đĩa vẫn trọn trong khung.
 */
export const GALAXY_COMPACT_DIRECTION = new THREE.Vector3(0, 22, 10);
export const GALAXY_TOP_DIRECTION = new THREE.Vector3(0, 1, 0.0005);
export const GALAXY_SIDE_DIRECTION = new THREE.Vector3(0, 0.4, 23);

/**
 * Chiều cao thanh điều khiển nổi ước lượng theo bề ngang sân khấu:
 * một hàng ở desktop (đáy 16 + đệm 16 + nút 44). Mobile panel mặc
 * định ẩn (Linh 2026-12-21) nên chỉ còn nút mắt/tàu 44px ở mép —
 * chừa 64px thay vì 148px của panel hai hàng cũ, đĩa không còn bị
 * đẩy lên cao để lại khoảng đen lớn phía dưới.
 */
export function galaxyOverlayBottomPx(stageWidthPx: number): number {
  return stageWidthPx < 640 ? 64 : 88;
}
