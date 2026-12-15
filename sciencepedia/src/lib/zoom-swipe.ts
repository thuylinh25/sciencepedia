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
 *
 * MOB-12 (audit UX 2026-12-15) bổ sung vuốt ngang MỘT ngón
 * (`classifyOneFingerFlick`): một ngón kéo chậm vẫn là xoay cảnh như cũ,
 * chỉ cú hất ngang nhanh + dứt khoát (đủ xa, đủ nhanh, ngang lấn át dọc
 * rõ rệt) mới đổi cấp — cùng nguyên tắc "tốc độ phân biệt ý định" đã dùng
 * để tách vuốt hai ngón khỏi pan chậm. Pinch hai ngón giữ nguyên một
 * nghĩa duy nhất là đẩy camera.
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

/** Quãng ngang tối thiểu của cú hất một ngón, px. Xa hơn ngưỡng hai ngón
    vì một ngón còn mang cử chỉ xoay — hất ngắn phải ở lại với xoay. */
export const FLICK_MIN_DISTANCE_PX = 72;

/** Hất phải nhanh: quá thời gian này là kéo xoay có chủ đích. */
export const FLICK_MAX_DURATION_MS = 320;

/** Ngang phải lấn át dọc ít nhất chừng này lần, kẻo vuốt chéo khi xoay
    cảnh bị đọc thành đổi cấp. */
export const FLICK_MIN_AXIS_RATIO = 2.5;

export type OneFingerFlickSample = {
  /** Ngón đã đi theo chiều ngang, px. Dương = hất sang phải. */
  deltaX: number;
  /** Ngón đã đi theo chiều dọc, px. */
  deltaY: number;
  /** Thời gian từ lúc đặt ngón xuống, mili giây. */
  durationMs: number;
};

/**
 * Cú hất ngang một ngón có phải lệnh đổi cấp không. Hất sang trái
 * (`deltaX` âm) là Thu vào — cùng chiều "tiến tới" của phím → và của
 * carousel; hất sang phải là Lùi ra. Kéo chậm (xoay), hất ngắn, và
 * vuốt chéo đều trả `null` để OrbitControls giữ trọn cử chỉ.
 */
export function classifyOneFingerFlick(
  sample: OneFingerFlickSample,
): ZoomSwipeDirection | null {
  if (sample.durationMs > FLICK_MAX_DURATION_MS) return null;
  if (Math.abs(sample.deltaX) < FLICK_MIN_DISTANCE_PX) return null;
  if (Math.abs(sample.deltaX) < Math.abs(sample.deltaY) * FLICK_MIN_AXIS_RATIO)
    return null;
  return sample.deltaX < 0 ? "in" : "out";
}
