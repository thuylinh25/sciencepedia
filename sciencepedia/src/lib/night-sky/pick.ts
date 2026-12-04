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
