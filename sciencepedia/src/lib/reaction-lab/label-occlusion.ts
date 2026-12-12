/**
 * Độ hiện của nhãn DOM (drei <Html>) trước các cầu che khuất.
 *
 * Nhãn Html là phần tử DOM chiếu lên màn hình — luôn vẽ TRÊN canvas,
 * không có kiểm tra độ sâu. Trong khối mạng ion 2×2×2 (muối ăn, MgO),
 * nhãn của ion lớp sau chiếu đúng lên cầu lớp trước: cầu trước mang hai
 * nhãn chồng nhau và nhãn điện tích nhập vào nhau. Hàm này tính, cho
 * một điểm neo nhãn, mức bị các cầu phía trước che (0 = che hẳn,
 * 1 = hiện trọn) để cảnh mờ/ẩn nhãn bị che thay vì để nó xuyên qua cầu.
 */

export type Vec3Tuple = [number, number, number];

export interface OccluderSphere {
  center: Vec3Tuple;
  radius: number;
}

/**
 * Mức hiện 0..1 của nhãn tại `labelPos` nhìn từ `cameraPos`, với các
 * cầu `occluders` có thể che nó. Cầu nằm sau nhãn (xa camera hơn điểm
 * neo) không che. Vùng chuyển mềm `softEdge` (đơn vị thế giới) quanh
 * mép cầu cho nhãn mờ dần khi camera xoay, thay vì bật/tắt đột ngột.
 */
export function labelVisibility(
  cameraPos: Vec3Tuple,
  labelPos: Vec3Tuple,
  occluders: OccluderSphere[],
  softEdge = 0.08,
): number {
  const dx = labelPos[0] - cameraPos[0];
  const dy = labelPos[1] - cameraPos[1];
  const dz = labelPos[2] - cameraPos[2];
  const dist = Math.hypot(dx, dy, dz);
  if (dist === 0) return 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const uz = dz / dist;

  let visibility = 1;
  for (const sphere of occluders) {
    const rx = sphere.center[0] - cameraPos[0];
    const ry = sphere.center[1] - cameraPos[1];
    const rz = sphere.center[2] - cameraPos[2];
    // Khoảng cách dọc tia camera → nhãn tới điểm gần tâm cầu nhất.
    const t = rx * ux + ry * uy + rz * uz;
    // Cầu sau camera, hoặc tâm cầu ở sau điểm neo nhãn: không che.
    // (Nhãn ký hiệu neo tại tâm ion của chính nó nên ion đó phải được
    // loại khỏi danh sách che ở phía gọi.)
    if (t <= 0 || t >= dist) continue;
    const perpSq = rx * rx + ry * ry + rz * rz - t * t;
    const perp = Math.sqrt(Math.max(0, perpSq));
    const inner = sphere.radius - softEdge;
    const outer = sphere.radius + softEdge;
    if (perp >= outer) continue;
    const v = perp <= inner ? 0 : (perp - inner) / (outer - inner);
    if (v < visibility) visibility = v;
    if (visibility === 0) break;
  }
  return visibility;
}

/**
 * Độ hiện của cặp nhãn (ký hiệu + điện tích) của một ion.
 * `occluders` là các cầu KHÁC (không gồm chính ion này).
 *
 * Nhãn điện tích neo trong KHÔNG GIAN MÀN HÌNH (xem
 * `chargeSuperscriptOffsetPx`): chiếu tâm ion lên màn hình rồi lệch
 * lên-phải khoảng một bán kính cầu đã chiếu, như dấu mũ đánh máy.
 * Neo cố định trong không gian 3D (bản cũ lệch [0,48; 0,48] theo trục
 * thế giới) không bao giờ bền: camera tự xoay thì điểm neo quay ra
 * sau hình chiếu cầu của chính ion đó, và logic che khuất mờ nó đi —
 * dấu "+" của Na lớp trước chỉ còn ló một mẩu ở mép trên cầu, dấu "−"
 * của Cl mất hẳn (ảnh kiểm production 2026-12-12, sau hai vòng tăng
 * tương phản/độ lệch vẫn không đọc được). Neo màn hình thì theo cấu
 * trúc không thể nấp sau cầu của chính nó ở bất kỳ phương vị nào, nên
 * độ hiện của điện tích chỉ còn theo chính ion: ion bị che tới đâu,
 * cả ký hiệu lẫn điện tích mờ tới đó (giữ nguyên chống xuyên lớp sau
 * của vòng sửa đầu).
 */
export function ionLabelVisibility(
  cameraPos: Vec3Tuple,
  ionCenter: Vec3Tuple,
  occluders: OccluderSphere[],
): { symbol: number; charge: number } {
  const symbol = labelVisibility(cameraPos, ionCenter, occluders);
  return { symbol, charge: symbol };
}

/**
 * Bán kính (px) của hình chiếu một cầu bán kính `radiusWorld` ở cự ly
 * `distance` từ camera, góc nhìn dọc `fovDeg`, khung cao
 * `viewportHeightPx`. Dùng góc trương thật của cầu
 * (tan(asin(r/d))) thay vì xấp xỉ r/d — hai công thức chỉ lệch nhau
 * khi cầu rất gần camera, đúng lúc nhãn cần neo chính xác nhất.
 */
export function projectedRadiusPx(
  radiusWorld: number,
  distance: number,
  fovDeg: number,
  viewportHeightPx: number,
): number {
  if (distance <= radiusWorld) return viewportHeightPx;
  const tanHalfFov = Math.tan(((fovDeg / 2) * Math.PI) / 180);
  const tanAngularRadius = Math.tan(Math.asin(radiusWorld / distance));
  return (tanAngularRadius / tanHalfFov) * (viewportHeightPx / 2);
}

/** Khoảng hở (px) từ mép hình chiếu cầu tới tâm nhãn điện tích. */
export const CHARGE_LABEL_CLEARANCE_PX = 6;

/**
 * Lệch màn hình (px) của nhãn điện tích so với tâm ion đã chiếu:
 * lên-phải theo đường chéo 45°, tâm nhãn cách tâm ion đúng một bán
 * kính đã chiếu + khoảng hở — tức tâm nhãn luôn nằm NGOÀI hình chiếu
 * cầu của chính ion, ở mọi phương vị camera và mọi mức zoom. Đây là
 * bất biến mà neo 3D cố định không giữ được khi camera tự xoay.
 */
export function chargeSuperscriptOffsetPx(radiusPx: number): {
  x: number;
  y: number;
} {
  const component =
    (radiusPx + CHARGE_LABEL_CLEARANCE_PX) * Math.SQRT1_2;
  return { x: component, y: -component };
}
