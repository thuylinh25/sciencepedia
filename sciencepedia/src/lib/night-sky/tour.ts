import {
  isMoonFaint,
  type BodyName,
  type SkyReport,
} from "@/lib/night-sky/astro";

/**
 * Tour dẫn "ngắm sao" — hàm thuần trên một ảnh chụp báo cáo bầu trời
 * (`SkyReport`).
 *
 * ## Vì sao sinh từ ảnh chụp, không viết cứng
 *
 * Một tour viết cứng ("điểm dừng 1: Sao Kim") sẽ nói dối vào những đêm
 * Sao Kim đang ở dưới chân trời. Tour ở đây được DỰNG từ chính danh sách
 * đang nhìn thấy tại nơi + lúc đang xem: chỉ thiên thể đang ở trên chân
 * trời mới thành điểm dừng, thứ tự theo độ cao giảm dần sau Mặt Trăng.
 * Không đủ hai thiên thể trên trời thì `enough` là `false` và giao diện
 * đề nghị nhảy tới hoàng hôn thay vì dẫn một tour rỗng.
 *
 * Tour từng có bài trắc nghiệm nhanh ở điểm dừng cuối; Linh bỏ nó
 * 2026-12-03 — tour giờ kết thúc ở thiên thể cuối cùng.
 */

export type TourStop =
  | { kind: "intro" }
  | { kind: "object"; body: BodyName };

export type BuiltTour = {
  enough: boolean;
  stops: TourStop[];
  objectBodies: BodyName[];
};

/** Tối đa 4 điểm dừng thiên thể: đủ dài để thành một chuyến đi, đủ ngắn
    để không thành bài giảng. */
const MAX_OBJECT_STOPS = 4;
/** Tối thiểu 2 thiên thể trên chân trời mới gọi là một tour. */
const MIN_OBJECT_STOPS = 2;

export function buildTourStops(report: SkyReport): BuiltTour {
  const picked: BodyName[] = [];

  /* Trăng trên chân trời nhưng phần sáng dưới ngưỡng mờ
     (`MOON_FAINT_ILLUMINATION`, ~5%) thì KHÔNG thành điểm dừng: một
     lưỡi liềm trăng non gần như vô hình không phải thứ để dẫn khách
     tới xem — QA production 2026-12-08 bắt được tour mở đầu bằng
     Trăng non 1% giữa trời sáng. */
  if (report.moon.altitudeDeg > 0 && !isMoonFaint(report.moon.illumFraction))
    picked.push("Moon");
  const planetsUp = report.planets
    .filter((planet) => planet.altitudeDeg > 0)
    .sort((a, b) => b.altitudeDeg - a.altitudeDeg);
  for (const planet of planetsUp) {
    if (picked.length >= MAX_OBJECT_STOPS) break;
    picked.push(planet.body);
  }

  const enough = picked.length >= MIN_OBJECT_STOPS;
  return {
    enough,
    objectBodies: picked,
    stops: enough
      ? [
          { kind: "intro" },
          ...picked.map((body): TourStop => ({ kind: "object", body })),
        ]
      : [],
  };
}

/**
 * Tour cho khung đang xem — NGUỒN SỰ THẬT DUY NHẤT của cả hai đầu:
 * panel "Tối nay" đếm số thiên thể từ báo cáo nó hiển thị, và nút bắt
 * đầu tour phải dựng tour từ đúng báo cáo đó.
 *
 * Ban ngày, panel hiển thị báo cáo HOÀNG HÔN (`eveningReport`) trong
 * khi báo cáo giờ đang xem (`report`) là trời sáng — hai báo cáo cho
 * hai tour khác nhau. Trước PR sửa 2026-12-08, panel đếm theo báo cáo
 * hoàng hôn còn `startTour` dựng theo báo cáo giờ đang xem: số thiên
 * thể hứa ở nút lệch số điểm dừng thật, và tour chạy ngay giữa trời
 * sáng mà không nhảy tới hoàng hôn như đã hứa. Mọi đường bắt đầu tour
 * từ giao diện đang xem đều đi qua hàm này; phía trang còn phải nhảy
 * giờ đang xem tới mốc hoàng hôn khi `eveningReport` khác null.
 */
export function buildTourForView(
  report: SkyReport,
  eveningReport: SkyReport | null,
): BuiltTour {
  return buildTourStops(eveningReport ?? report);
}
