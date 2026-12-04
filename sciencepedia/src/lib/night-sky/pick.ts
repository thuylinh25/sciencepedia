/**
 * Chọn thiên thể bằng cách bấm thẳng lên khung trời.
 *
 * Engine (VirtualSky) tự tính được RA/Dec tại điểm bấm, nhưng danh mục
 * của nó không phải danh mục của trang — panel thông tin cần đúng
 * `CatalogEntry` của Sciencepedia. Nên việc khớp diễn ra ở đây, trong
 * KHÔNG GIAN MÀN HÌNH: trang đưa vào vị trí (độ cao, phương vị) hiện
 * tại của mọi thiên thể chọn được, SkyCanvas chiếu từng vị trí sang
 * pixel bằng chính phép chiếu của engine rồi lấy thiên thể gần điểm
 * bấm nhất. Khớp trong không gian màn hình tránh được mọi lệch hệ toạ
 * độ (tiến động J2000 ↔ của ngày, quang sai) — thứ được vẽ ở đâu thì
 * bấm trúng ở đó.
 */

export type PickCandidate = {
  /** Id trong SKY_CATALOG của trang. */
  id: string;
  altDeg: number;
  azDeg: number;
};

export type ProjectedPoint = { xPx: number; yPx: number } | null;

/**
 * Id của thiên thể gần điểm bấm nhất, hoặc null khi không thiên thể
 * nào nằm trong bán kính `maxDistancePx`.
 *
 * Thiên thể có phép chiếu null (engine chưa sẵn sàng) hoặc chiếu ra
 * NGOÀI khung (sau lưng phép chiếu stereo, ngoài mép) bị bỏ qua: một
 * điểm ngoài khung không bao giờ là thứ người đọc vừa bấm.
 */
export function nearestPickCandidateId(
  candidates: readonly PickCandidate[],
  project: (altDeg: number, azDeg: number) => ProjectedPoint,
  x: number,
  y: number,
  maxDistancePx: number,
  bounds: { width: number; height: number },
): string | null {
  let bestId: string | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    const point = project(candidate.altDeg, candidate.azDeg);
    if (!point) continue;
    if (
      point.xPx < 0 ||
      point.xPx > bounds.width ||
      point.yPx < 0 ||
      point.yPx > bounds.height
    ) {
      continue;
    }
    const distance = Math.hypot(point.xPx - x, point.yPx - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestId = candidate.id;
    }
  }
  return bestDistance <= maxDistancePx ? bestId : null;
}

export type AltAzPoint = { altDeg: number; azDeg: number };

/**
 * Hình một chòm sao tại thời điểm bấm: điểm neo (vị trí đại diện trong
 * danh mục) + các đỉnh ranh giới IAU, tất cả đã đổi sang (độ cao,
 * phương vị) tại nơi/giờ đang xem.
 */
export type ConstellationShape = {
  id: string;
  anchor: AltAzPoint;
  vertices: readonly AltAzPoint[];
};

/** Thuật toán tia (ray casting) trên đa giác màn hình đã chiếu. */
export function pointInScreenPolygon(
  x: number,
  y: number,
  polygon: readonly { xPx: number; yPx: number }[],
): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (
      a.yPx > y !== b.yPx > y &&
      x < ((b.xPx - a.xPx) * (y - a.yPx)) / (b.yPx - a.yPx) + a.xPx
    ) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Chòm sao tại điểm bấm, hoặc null.
 *
 * Ưu tiên vùng ranh giới thật: điểm nằm trong đa giác của chòm nào thì
 * chọn chòm đó (nếu phép chiếu làm hai vùng chồng nhau — có thể xảy ra
 * sát mép khung — lấy chòm có điểm neo gần điểm bấm hơn). Một chòm chỉ
 * được xét vùng khi MỌI đỉnh của nó chiếu được và nằm trong khung mở
 * rộng gấp đôi: phép chiếu stereo với đỉnh ở phía sau lưng sẽ cho toạ
 * độ rác, và một đa giác rác thì thà không xét còn hơn chọn sai.
 *
 * Không trúng vùng nào thì lùi về điểm neo: bấm gần nhãn/điểm đại diện
 * của chòm (trong `anchorRadiusPx`) cũng chọn chòm đó — cứu các chòm
 * đang bị mép khung cắt dở, vốn bị loại khỏi vòng xét vùng ở trên.
 */
export function constellationPickAtPoint(
  shapes: readonly ConstellationShape[],
  project: (altDeg: number, azDeg: number) => ProjectedPoint,
  x: number,
  y: number,
  bounds: { width: number; height: number },
  anchorRadiusPx = 56,
): string | null {
  let hitId: string | null = null;
  let hitAnchorDistance = Number.POSITIVE_INFINITY;
  let fallbackId: string | null = null;
  let fallbackDistance = Number.POSITIVE_INFINITY;

  for (const shape of shapes) {
    if (shape.anchor.altDeg <= 0) continue;
    const anchor = project(shape.anchor.altDeg, shape.anchor.azDeg);
    if (!anchor) continue;
    if (
      anchor.xPx < 0 ||
      anchor.xPx > bounds.width ||
      anchor.yPx < 0 ||
      anchor.yPx > bounds.height
    ) {
      continue;
    }
    const anchorDistance = Math.hypot(anchor.xPx - x, anchor.yPx - y);
    if (anchorDistance < fallbackDistance) {
      fallbackDistance = anchorDistance;
      fallbackId = shape.id;
    }

    let testable = shape.vertices.length >= 3;
    const polygon: { xPx: number; yPx: number }[] = [];
    if (testable) {
      for (const vertex of shape.vertices) {
        const point = project(vertex.altDeg, vertex.azDeg);
        if (
          !point ||
          point.xPx < -bounds.width ||
          point.xPx > 2 * bounds.width ||
          point.yPx < -bounds.height ||
          point.yPx > 2 * bounds.height
        ) {
          testable = false;
          break;
        }
        polygon.push(point);
      }
    }
    if (
      testable &&
      pointInScreenPolygon(x, y, polygon) &&
      anchorDistance < hitAnchorDistance
    ) {
      hitAnchorDistance = anchorDistance;
      hitId = shape.id;
    }
  }

  if (hitId) return hitId;
  return fallbackDistance <= anchorRadiusPx ? fallbackId : null;
}
