import type { TourStop } from "@/lib/galaxy-data";

/**
 * Vị trí camera của một chặng chuyến bay: lùi ra ngoài đĩa theo hướng
 * tâm → đích và nâng cao trên mặt phẳng đĩa.
 *
 * Linh 2026-12-22: chặng Hệ Mặt Trời cũ đứng cách đích 1,6 đơn vị, cao
 * 0,5 — camera nằm sát trong đĩa, khung hình đầy sao, không thấy vị trí
 * Mặt Trời lẫn ngữ cảnh đĩa. Nay mọi chặng đứng xa và cao đủ để chủ thể
 * cùng ngữ cảnh quanh nó nằm trọn trong khung (khoảng cách/độ cao khai
 * trong TOUR_STOPS, test khóa sàn).
 */
export function tourCameraPosition(
  stop: TourStop,
): [number, number, number] {
  const [tx, ty, tz] = stop.target;
  const radial = Math.hypot(tx, tz);
  // Đích ở tâm (phình trung tâm, Sagittarius A*): chọn hướng +x cố định.
  const ux = radial < 1e-6 ? 1 : tx / radial;
  const uz = radial < 1e-6 ? 0 : tz / radial;
  return [
    tx + ux * stop.distance,
    ty + stop.height,
    tz + uz * stop.distance,
  ];
}

/** Độ nâng cung bay giữa hai chặng, đơn vị cảnh — đường bay vòng lên
 * trên mặt phẳng đĩa thay vì cắt thẳng xuyên qua đĩa sao. */
export const TOUR_ARC_LIFT = 2.2;
