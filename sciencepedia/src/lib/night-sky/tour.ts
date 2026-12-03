import { type BodyName, type SkyReport } from "@/lib/night-sky/astro";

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

  if (report.moon.altitudeDeg > 0) picked.push("Moon");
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
