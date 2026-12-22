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

/**
 * Nhãn chỉ đích của một chặng (Linh 2026-12-22: "khi đến đâu phải có
 * text chỉ vào đó"). Thẻ lời dẫn ở mép sân khấu gọi tên chặng nhưng
 * không nói chặng đó NẰM Ở ĐÂU trong đĩa: chặng Nhánh Orion và Phần
 * phình trung tâm không có nhãn mốc nào trong cảnh, chặng còn lại nhãn
 * mốc lệch khỏi điểm đích và không có đường chỉ. Nên chuyến bay tự
 * mang nhãn của nó: vòng ngắm quanh đúng `stop.target`, đường chỉ
 * đứng nối lên nhãn tên chặng phía trên — hiện bất kể công tắc nhãn
 * chung đang bật hay tắt, vì đây là nội dung của chuyến bay.
 */
export type TourStopMarker = {
  color: string;
  /** Bán kính vòng ngắm quanh điểm đích, đơn vị cảnh. */
  ringRadius: number;
  /** Nhãn treo cao trên điểm đích bao nhiêu, đơn vị cảnh. */
  labelHeight: number;
};

const TOUR_STOP_MARKERS: Record<string, TourStopMarker> = {
  // Đích là chấm Mặt Trời: vòng nhỏ ôm chấm, nhãn cao hơn nhãn Mặt
  // Trời thường (LABEL_HEIGHT 1,6) để hai nhãn không chồng nhau —
  // nhãn mốc thường bị ẩn trong chuyến bay, nhưng đường chỉ của
  // SunMarker vẫn còn.
  "solar-system": { color: "#fde047", ringRadius: 0.55, labelHeight: 2.4 },
  // Cùng điểm đích với chặng trước nhưng chủ thể là cả nhánh phụ:
  // vòng rộng hơn hẳn để đọc ra "vùng này", không phải một ngôi sao.
  "orion-arm": { color: "#7dd3fc", ringRadius: 1.6, labelHeight: 2.6 },
  "sagittarius-arm": { color: "#93c5fd", ringRadius: 1.4, labelHeight: 2.2 },
  // Phình trung tâm là khối sao bán kính BULGE_RADIUS 2,2: vòng ôm
  // gần hết khối, nhãn treo trên khối.
  bulge: { color: "#fbbf24", ringRadius: 2.3, labelHeight: 3.2 },
  // Hố đen ở tâm: vòng nhỏ siết vào đúng tâm, tách khỏi vòng phình
  // của chặng trước dù cùng một điểm đích.
  "sgr-a": { color: "#fb923c", ringRadius: 0.7, labelHeight: 2.2 },
};

export function tourStopMarker(stop: TourStop): TourStopMarker {
  return (
    TOUR_STOP_MARKERS[stop.id] ?? {
      color: "#fde047",
      ringRadius: 1,
      labelHeight: 2.4,
    }
  );
}

/**
 * Góc quay đĩa cần đưa về khi chuyến bay bắt đầu.
 *
 * Đĩa quay tự do trước chuyến bay và chỉ DỪNG quay khi bay, nên góc
 * tích luỹ lúc bấm bay là tuỳ ý; trong khi toạ độ đích của các chặng
 * (và camera TourRig ngắm vào) là toạ độ chưa quay. Không đưa đĩa về
 * góc nhà thì camera ngắm một điểm, chủ thể thật nằm ở điểm khác —
 * đúng cảnh "bay sai tọa độ" Linh báo 2026-12-22. Đưa về bội số 2π
 * gần nhất để đĩa chỉ trượt tối đa nửa vòng thay vì quay ngược cả
 * vòng đã tích luỹ.
 */
export function tourHomeRotation(rotationY: number): number {
  return Math.round(rotationY / (Math.PI * 2)) * Math.PI * 2;
}
