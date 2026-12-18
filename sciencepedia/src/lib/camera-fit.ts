/**
 * Khớp khung camera theo hình chiếu THẬT của mô hình.
 *
 * Bài học từ audit mobile 2026-12-08: hệ số cứng theo bán kính cầu bao
 * (đoán từ đường chéo hộp) chỉ vừa trên canvas desktop khổ ngang. Sang
 * canvas mobile khổ dọc, góc nhìn ngang thu hẹp theo tỉ lệ khung nên mô
 * hình tràn hai bên; vài mô hình (DNA, insulin) tràn cả chiều dọc vì
 * hình chiếu thật lớn hơn ước lượng cầu.
 *
 * Công thức lõi: với mỗi điểm cực trị c (đo quanh pivot), điều kiện để
 * điểm đó nằm trong khung tại khoảng cách d là
 *   d ≥ dot(c, dir) + |dot(c, up)| / tan(fov/2)        (chiều dọc)
 *   d ≥ dot(c, dir) + |dot(c, right)| / (tan(fov/2)·aspect)  (chiều ngang)
 * Lấy max trên mọi điểm → khoảng cách tối thiểu đúng cho tập điểm đó.
 * (Dạng "max riêng từng trục rồi cộng độ sâu" thì quá tay với bề mặt
 * cong: điểm cao nhất và điểm gần nhất của một khối cầu là hai điểm
 * khác nhau — cộng cả hai làm camera lùi thừa ~30%.)
 *
 * Người gọi thường lấy max(khoảng cách này, khung hình quen đã duyệt)
 * để không bao giờ lại gần hơn khung hình cũ — chỉ lùi ra khi mô hình
 * thật sự bị cắt.
 */

export type Vec3Like = { x: number; y: number; z: number };

function cross(a: Vec3Like, b: Vec3Like): Vec3Like {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dot(a: Vec3Like, b: Vec3Like): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/** Ba trục camera tại hướng nhìn `dir` (đơn vị, từ pivot về phía camera). */
function cameraAxes(dir: Vec3Like): { right: Vec3Like; upv: Vec3Like } {
  // right = normalize(cross(up, dir)); dir gần song song trục Y thì dùng
  // trục X làm phải dự phòng.
  let right = cross({ x: 0, y: 1, z: 0 }, dir);
  const rl = Math.hypot(right.x, right.y, right.z);
  right =
    rl < 1e-6
      ? { x: 1, y: 0, z: 0 }
      : { x: right.x / rl, y: right.y / rl, z: right.z / rl };
  return { right, upv: cross(dir, right) };
}

/** Khoảng cách tối thiểu để mọi điểm trong `coords` (xyz nối tiếp, đã
 * trừ pivot) lọt khung — xem công thức ở đầu file. */
function fitFromCoords(
  coords: ArrayLike<number>,
  dir: Vec3Like,
  fovDeg: number,
  aspect: number,
  margin: number,
): number {
  const { right, upv } = cameraAxes(dir);
  const tanV = Math.tan(((fovDeg * Math.PI) / 180) / 2);
  const tanH = tanV * Math.max(aspect, 0.05);
  let worst = 0;
  for (let i = 0; i + 2 < coords.length; i += 3) {
    const c: Vec3Like = { x: coords[i], y: coords[i + 1], z: coords[i + 2] };
    const need =
      dot(c, dir) +
      Math.max(Math.abs(dot(c, upv)) / tanV, Math.abs(dot(c, right)) / tanH);
    if (need > worst) worst = need;
  }
  return worst * margin;
}

export function boxFitDistance(args: {
  /** Kích thước đầy đủ của hộp bao (world units) */
  size: Vec3Like;
  /** Tâm hộp bao */
  center: Vec3Like;
  /** Điểm camera ngắm tới (controls.target) */
  pivot: Vec3Like;
  /** Hướng đơn vị từ pivot về phía camera */
  dir: Vec3Like;
  /** FOV dọc của camera (độ) */
  fovDeg: number;
  /** Tỉ lệ rộng/cao của canvas */
  aspect: number;
  /** Hệ số lề an toàn, mặc định 1.12 — bề mặt cong nhô ra ngoài đám
   * điểm đỉnh lấy mẫu một chút, 7% đo thực tế bị ăn gần hết. */
  margin?: number;
}): number {
  const { size, center, pivot, dir, fovDeg, aspect } = args;
  const corners: number[] = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        corners.push(
          center.x + (sx * size.x) / 2 - pivot.x,
          center.y + (sy * size.y) / 2 - pivot.y,
          center.z + (sz * size.z) / 2 - pivot.z,
        );
      }
    }
  }
  return fitFromCoords(corners, dir, fovDeg, aspect, args.margin ?? 1.12);
}

/**
 * Như `boxFitDistance` nhưng đo trên ĐÁM ĐIỂM đỉnh thật của mô hình
 * (lấy mẫu lúc nạp, toạ độ world, đóng gói xyz nối tiếp). Đám điểm cho
 * hình chiếu đúng của mô hình — hộp bao thì phồng ở các góc rỗng (mô
 * hình thuôn/chân dài như nơron bị lùi camera quá xa), nên khi có điểm
 * thật thì ưu tiên hàm này.
 */
/**
 * Như `boxFitDistance` nhưng lấy khoảng cách lớn nhất trên 12 phương vị
 * quay quanh trục Y tại cùng cao độ của `dir`. Khung hình tính theo một
 * hướng nhìn duy nhất chỉ đúng ở hướng đó: khi camera tự xoay
 * (OrbitControls autoRotate) sang phương vị khác, hình chiếu của hộp
 * thay đổi và mô hình lại tràn mép (Reaction Lab báo 2026-12-09 — camera
 * cố định 7,4 khớp vừa ở hướng trước nhưng cắt hai phân tử nước khi
 * xoay). Lấy max trên vòng phương vị thì khoảng cách giữ đúng ở mọi
 * góc xoay ngang tại cao độ đó.
 */
export function orbitFitDistance(args: {
  /** Kích thước đầy đủ của hộp bao (world units) */
  size: Vec3Like;
  /** Tâm hộp bao */
  center: Vec3Like;
  /** Điểm camera ngắm tới (controls.target) */
  pivot: Vec3Like;
  /** Hướng đơn vị từ pivot về phía camera — chỉ cao độ của nó được giữ */
  dir: Vec3Like;
  /** FOV dọc của camera (độ) */
  fovDeg: number;
  /** Tỉ lệ rộng/cao của canvas */
  aspect: number;
  /** Hệ số lề an toàn, áp một lần trên kết quả lớn nhất (mặc định 1.12) */
  margin?: number;
}): number {
  const { dir } = args;
  let worst = 0;
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const rotated: Vec3Like = {
      x: dir.x * cos + dir.z * sin,
      y: dir.y,
      z: -dir.x * sin + dir.z * cos,
    };
    worst = Math.max(
      worst,
      boxFitDistance({ ...args, dir: rotated, margin: 1 }),
    );
  }
  return worst * (args.margin ?? 1.12);
}

/* ------------------------------------------------------------------ */
/*  Hộp đường morph: hợp nhất AABB của mọi trạng thái hoạt cảnh        */
/* ------------------------------------------------------------------ */

/**
 * Hộp bao hợp nhất của một tập hình cầu (tâm + bán kính), dạng
 * {min, max} thuần — không phụ thuộc three.js để kiểm thử được.
 *
 * Dùng cho hộp "đường morph" của Reaction Lab: một nguyên tử lerp
 * thẳng từ `from` sang `to` quét đúng đoạn thẳng nối hai tâm, và hộp
 * trục của đoạn thẳng đó nằm trọn trong hợp nhất của hai hộp đầu mút
 * (mỗi hộp đã cộng bán kính nguyên tử). Hợp nhất hộp của MỌI trạng
 * thái then chốt — điểm đầu, điểm cuối, và các điểm cực trị giữa
 * đường (đỉnh cung bay của electron, vị trí cặp ion trước khi vào
 * mạng…) — vì vậy phủ toàn bộ đường di chuyển. Rig khớp khung theo
 * hộp này ngay từ khung hình đầu tiên, thay vì chờ đo tích luỹ tới
 * khi hoạt cảnh kết thúc mới biết trạng thái cuối rộng tới đâu (khung
 * hình đầu chỉ vừa phía chất tham gia thì giữa morph mô hình bị cắt —
 * Reaction Lab báo 2026-12-09).
 */
export function spheresBox(
  spheres: { center: Vec3Like; radius: number }[],
): { min: Vec3Like; max: Vec3Like } | null {
  if (spheres.length === 0) return null;
  const min = { x: Infinity, y: Infinity, z: Infinity };
  const max = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (const s of spheres) {
    min.x = Math.min(min.x, s.center.x - s.radius);
    min.y = Math.min(min.y, s.center.y - s.radius);
    min.z = Math.min(min.z, s.center.z - s.radius);
    max.x = Math.max(max.x, s.center.x + s.radius);
    max.y = Math.max(max.y, s.center.y + s.radius);
    max.z = Math.max(max.z, s.center.z + s.radius);
  }
  return { min, max };
}

export function pointsFitDistance(args: {
  /** Đám điểm world: [x0, y0, z0, x1, y1, z1, …] */
  points: ArrayLike<number>;
  /** Điểm camera ngắm tới (controls.target) */
  pivot: Vec3Like;
  /** Hướng đơn vị từ pivot về phía camera */
  dir: Vec3Like;
  /** FOV dọc của camera (độ) */
  fovDeg: number;
  /** Tỉ lệ rộng/cao của canvas */
  aspect: number;
  /** Hệ số lề an toàn, mặc định 1.12 — bề mặt cong nhô ra ngoài đám
   * điểm đỉnh lấy mẫu một chút, 7% đo thực tế bị ăn gần hết. */
  margin?: number;
}): number {
  const { points, pivot, dir, fovDeg, aspect } = args;
  const rel = new Float32Array(points.length);
  for (let i = 0; i + 2 < points.length; i += 3) {
    rel[i] = points[i] - pivot.x;
    rel[i + 1] = points[i + 1] - pivot.y;
    rel[i + 2] = points[i + 2] - pivot.z;
  }
  return fitFromCoords(rel, dir, fovDeg, aspect, args.margin ?? 1.12);
}

/**
 * Như `pointsFitDistance` nhưng lấy khoảng cách lớn nhất trên 12 phương
 * vị quay quanh trục Y tại cùng cao độ của `dir` — cho thẻ hub tự xoay
 * quanh Y: khung khớp ở góc đầu chưa đủ, mô hình cao/dài (mạch gỗ,
 * lông hút rễ, Golgi…) xoay sang phương vị khác lại tràn mép trên/dưới
 * (Linh báo ảnh thẻ khuyết 2026-12-18). Người gọi lấy max với khung
 * quen để chỉ lùi ra khi mô hình thật sự bị cắt.
 */
export function pointsOrbitFitDistance(args: {
  /** Đám điểm world: [x0, y0, z0, x1, y1, z1, …] */
  points: ArrayLike<number>;
  /** Điểm camera ngắm tới (controls.target) */
  pivot: Vec3Like;
  /** Hướng đơn vị từ pivot về phía camera — chỉ cao độ của nó được giữ */
  dir: Vec3Like;
  /** FOV dọc của camera (độ) */
  fovDeg: number;
  /** Tỉ lệ rộng/cao của canvas */
  aspect: number;
  /** Hệ số lề an toàn, áp một lần trên kết quả lớn nhất (mặc định 1.12) */
  margin?: number;
}): number {
  const { dir } = args;
  let worst = 0;
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const rotated: Vec3Like = {
      x: dir.x * cos + dir.z * sin,
      y: dir.y,
      z: -dir.x * sin + dir.z * cos,
    };
    worst = Math.max(
      worst,
      pointsFitDistance({ ...args, dir: rotated, margin: 1 }),
    );
  }
  return worst * (args.margin ?? 1.12);
}
