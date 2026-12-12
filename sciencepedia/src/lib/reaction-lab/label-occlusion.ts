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
    // loại khỏi danh sách che ở phía gọi; nhãn điện tích neo lệch ngoài
    // mặt cầu nên cầu của chính nó vẫn tính — xoay ra sau là nó bị che.)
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
 * Nhãn điện tích neo lệch khỏi tâm ion nên có thể "ló" qua khe giữa
 * các cầu phía trước ngay cả khi ion của nó bị che hẳn — và chiếu
 * trùng lên nhãn điện tích của ion phía trước (2+ chồng 2−). Vì vậy
 * nhãn điện tích ẩn theo chính ion của nó: tâm ion bị che tới đâu,
 * điện tích mờ tới đó, ngoài phần bị các cầu (kể cả cầu của chính nó
 * khi camera xoay ra sau) che trực tiếp tại điểm neo.
 */
export function ionLabelVisibility(
  cameraPos: Vec3Tuple,
  ionCenter: Vec3Tuple,
  chargeAnchor: Vec3Tuple | null,
  ownRadius: number,
  occluders: OccluderSphere[],
): { symbol: number; charge: number } {
  const symbol = labelVisibility(cameraPos, ionCenter, occluders);
  if (!chargeAnchor) return { symbol, charge: 0 };
  const anchorVisibility = labelVisibility(cameraPos, chargeAnchor, [
    ...occluders,
    { center: ionCenter, radius: ownRadius },
  ]);
  return { symbol, charge: Math.min(symbol, anchorVisibility) };
}
