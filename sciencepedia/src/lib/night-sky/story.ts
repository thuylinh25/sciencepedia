import { SKY_TARGETS } from "../sky-data";

/**
 * Phần "câu chuyện" của thẻ thiên thể: ánh xạ sang Bản đồ bầu trời sâu
 * và phép tính thời gian ánh sáng. Mọi hàm ở đây thuần dữ liệu để kiểm
 * thử được; phần trình bày (định dạng số theo ngôn ngữ, câu chữ) nằm ở
 * `object-panel.tsx`.
 */

/**
 * Ánh xạ TƯỜNG MINH id danh mục của trang mô phỏng → id đích trong
 * `SKY_TARGETS` của Bản đồ bầu trời sâu. Chỉ thiên thể nào THẬT SỰ có
 * đích bên bản đồ sâu mới được vào bảng này — nút "Soi sâu" chỉ hiện
 * cho các mục ở đây, tuyệt đối không suy đoán đường dẫn theo tên.
 *
 * Betelgeuse là sao duy nhất giao nhau giữa hai danh mục (`star-…` bên
 * mô phỏng, `betelgeuse` bên bản đồ sâu). 8 thiên thể sâu mang id
 * `dso-<slug>` bên mô phỏng và ánh xạ thẳng sang đích cùng slug trong
 * `SKY_TARGETS` — slug hai bên giống nhau vì danh mục mô phỏng lấy
 * đúng các đích đã có của bản đồ sâu.
 */
export const DEEP_SKY_TARGET_BY_CATALOG_ID: Readonly<Record<string, string>> = {
  "star-betelgeuse": "betelgeuse",
  "dso-m31": "m31",
  "dso-m42": "m42",
  "dso-m45": "m45",
  "dso-m13": "m13",
  "dso-m51": "m51",
  "dso-m104": "m104",
  "dso-m1": "m1",
  "dso-m87": "m87",
};

/**
 * Id đích bản đồ sâu của một mục danh mục, hoặc null nếu mục đó không
 * có đích. Đích ghi trong bảng ánh xạ mà không còn tồn tại trong
 * `SKY_TARGETS` cũng trả null — thà mất nút còn hơn dẫn tới trang rỗng.
 */
export function skyTargetForCatalogId(catalogId: string): string | null {
  const targetId = DEEP_SKY_TARGET_BY_CATALOG_ID[catalogId];
  if (!targetId) return null;
  return SKY_TARGETS.some((target) => target.id === targetId)
    ? targetId
    : null;
}

/** Tốc độ ánh sáng trong chân không (km/s) — hằng số SI định nghĩa. */
export const LIGHT_SPEED_KM_S = 299_792.458;

/** Thời gian ánh sáng đi hết một khoảng cách (km), tính bằng giây. */
export function lightSecondsFromKm(distanceKm: number): number {
  return distanceKm / LIGHT_SPEED_KM_S;
}

export type LightDuration = {
  value: number;
  unit: "second" | "minute" | "hour";
};

/**
 * Chọn đơn vị đọc cho một khoảng thời gian ánh sáng: giây khi dưới hai
 * phút (Trăng ≈ 1,3 giây), phút khi dưới 90 phút (Mặt Trời ≈ 8,3 phút,
 * Sao Thổ ≈ 75 phút), giờ cho phần còn lại (Sao Hải Vương ≈ 4,2 giờ).
 * Giá trị dưới 20 giữ một chữ số lẻ cho khỏi tròn thô (1,3 giây;
 * 8,3 phút); từ 20 trở lên làm tròn nguyên vì phần lẻ không còn nghĩa
 * ở độ lớn đó (75 phút thay vì 75,1 phút).
 */
export function lightDuration(totalSeconds: number): LightDuration {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return { value: 0, unit: "second" };
  }
  const round = (v: number) =>
    v < 20 ? Math.round(v * 10) / 10 : Math.round(v);
  if (totalSeconds < 120) return { value: round(totalSeconds), unit: "second" };
  if (totalSeconds < 5400)
    return { value: round(totalSeconds / 60), unit: "minute" };
  return { value: round(totalSeconds / 3600), unit: "hour" };
}

/**
 * Khung thời đại cho dòng thời gian ánh sáng của sao: ánh sáng rời sao
 * cách đây `yearsAgo` năm thì năm khởi hành là năm đang xem trừ đi số
 * năm đó, và thế kỷ của năm ấy là mốc kể chuyện ("từ thế kỷ 15").
 * Chỉ trả kết quả khi mốc đủ xa để gọi là một thời đại (≥ 50 năm) và
 * năm khởi hành còn trong Công nguyên — sao ở vài nghìn năm ánh sáng
 * (Deneb ≈ 2.029) cho năm khởi hành trước Công nguyên, kể "thế kỷ"
 * theo cách này sẽ sai, nên để null và panel chỉ nói số năm.
 */
export function lightDepartureEra(
  yearsAgo: number,
  now: Date,
): { year: number; century: number } | null {
  if (!Number.isFinite(yearsAgo)) return null;
  const rounded = Math.round(yearsAgo);
  if (rounded < 50) return null;
  const year = now.getFullYear() - rounded;
  if (year < 1) return null;
  return { year, century: Math.floor((year - 1) / 100) + 1 };
}

/** Thứ tự thế kỷ kiểu Anh: 1st, 2nd, 3rd, 4th … 11th–13th, 21st, 22nd, 23rd. */
export function centuryOrdinalEn(century: number): string {
  const mod100 = century % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${century}th`;
  switch (century % 10) {
    case 1:
      return `${century}st`;
    case 2:
      return `${century}nd`;
    case 3:
      return `${century}rd`;
    default:
      return `${century}th`;
  }
}
