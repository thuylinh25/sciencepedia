/**
 * Phân loại cử chỉ vuốt hai ngón trên sân khấu /zoom thành lệnh đổi cấp.
 *
 * Vì sao phải HAI ngón: cả bốn cảnh của hành trình đều bật OrbitControls với
 * `touches={{ ONE: ROTATE, TWO: DOLLY_PAN }}` — một ngón kéo là xoay cảnh,
 * hai ngón chụm là đẩy camera. Vuốt một ngón dọc sẽ giành mất cử chỉ xoay,
 * cử chỉ cảm ứng chính của trang. Vuốt hai ngón SONG SONG (hai ngón cùng
 * trượt một hướng, khoảng cách gần như không đổi) thì khác hẳn chụm: chụm
 * đổi khoảng cách giữa hai ngón, vuốt đổi vị trí của cả cặp. Lấy tiêu chí
 * đó làm ranh giới thì xoay (một ngón) và chụm (hai ngón xòe/thu) còn
 * nguyên; thứ duy nhất bị vuốt chiếm là hai ngón kéo lê chậm để pan —
 * và giới hạn thời gian ở dưới giữ lại cả trường hợp đó: kéo lê chậm
 * không tính là vuốt.
 *
 * Chiều: vuốt lên (trọng tâm đi lên, `deltaY` âm) là Thu vào — cùng quy ước
 * với con lăn trong `zoom-journey.tsx` (`deltaY < 0` → cấp sau, nhỏ hơn).
 */

export type ZoomSwipeDirection = "in" | "out";

/** Quãng đường trọng tâm hai ngón phải đi (px) mới tính là một cú vuốt.
    Ngưỡng này lọc chạm nhẹ và kéo ngắn; cùng cỡ ngưỡng 60px của con lăn. */
export const SWIPE_MIN_DISTANCE_PX = 48;

/** Một cú vuốt phải dứt khoát: quá thời gian này thì đó là kéo lê (pan
    bằng hai ngón trong OrbitControls), không phải vuốt đổi cấp. */
export const SWIPE_MAX_DURATION_MS = 600;

/** Khoảng cách hai ngón được phép thay đổi trong một cú vuốt, px tối thiểu.
    Vượt qua là cử chỉ chụm/xòe. Ngón tay đặt càng xa nhau thì cùng một độ
    lệch góc cho thay đổi tuyệt đối càng lớn, nên ngưỡng thật là
    max(giá trị này, 20% khoảng cách ban đầu) — xem `classifyZoomSwipe`. */
export const SWIPE_MIN_PINCH_TOLERANCE_PX = 24;

export type ZoomSwipeSample = {
  /** Trọng tâm hai ngón đã đi theo chiều dọc, px. Dương = vuốt xuống. */
  deltaY: number;
  /** Trọng tâm hai ngón đã đi theo chiều ngang, px. */
  deltaX: number;
  /** Khoảng cách hai ngón lúc bắt đầu, px. */
  startDistance: number;
  /** Khoảng cách hai ngón hiện tại, px. */
  distance: number;
  /** Thời gian từ lúc đặt hai ngón xuống, mili giây. */
  durationMs: number;
};

/**
 * Một mẫu cử chỉ có phải cú vuốt đổi cấp không, và theo chiều nào.
 * Trả `null` khi chưa đạt ngưỡng, khi cử chỉ là chụm/xòe, khi kéo quá
 * chậm, hoặc khi thành phần ngang lấn át thành phần dọc (vuốt chéo/xoay).
 */
export function classifyZoomSwipe(
  sample: ZoomSwipeSample,
): ZoomSwipeDirection | null {
  if (sample.durationMs > SWIPE_MAX_DURATION_MS) return null;
  const pinchChange = Math.abs(sample.distance - sample.startDistance);
  const pinchTolerance = Math.max(
    SWIPE_MIN_PINCH_TOLERANCE_PX,
    sample.startDistance * 0.2,
  );
  if (pinchChange > pinchTolerance) return null;
  if (Math.abs(sample.deltaY) < SWIPE_MIN_DISTANCE_PX) return null;
  if (Math.abs(sample.deltaX) > Math.abs(sample.deltaY)) return null;
  return sample.deltaY < 0 ? "in" : "out";
}
