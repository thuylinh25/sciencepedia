/**
 * Toán định vị nhãn HTML trong cảnh 3D — bản cài đặt duy nhất.
 *
 * ## Vì sao không dùng thẳng `<Html distanceFactor>` của drei
 *
 * drei đặt nhãn bằng `translate3d(x, y, 0) scale(s)` với x, y, s đều là
 * số thực liên tục: neo trôi theo phân số điểm ảnh và hệ số co giãn đổi
 * mỗi khung hình theo khoảng cách tới camera. Chữ nhỏ (11–12 px) bị vẽ
 * lại ở tỉ lệ phân số khác nhau từng khung — nét chữ "bắt" vào lưới điểm
 * ảnh ở hàng khác nhau luân phiên, nên mắt thấy chữ nhảy lên xuống trong
 * khi viên thuốc (viền vector) vẫn trôi mượt. Linh báo đúng hiện tượng
 * này ở nhãn hành tinh Hệ Mặt Trời và nhãn "208 Mly" trang Vũ trụ
 * (2026-12-14, đã chữa phần nhịp quay bằng smooth-delta) và nhãn Ngân Hà
 * (2026-12-15, phần còn lại chính là co giãn phân số này).
 *
 * Ba cảnh dùng `distanceFactor` — Ngân Hà, Hệ Mặt Trời, Vũ Trụ — là ba
 * cảnh từng bị báo rung chữ. Các cảnh nhãn cố định cỡ (Reaction Lab,
 * DNA) không bị. Đó là dấu vết của nguyên nhân.
 *
 * ## Cách chữa
 *
 * Giữ nguyên hành vi co giãn theo khoảng cách, nhưng lượng tử hoá cả hai
 * trục mà mắt nhạy nhất:
 *
 * · Vị trí neo làm tròn về điểm ảnh nguyên — viên thuốc và chữ di chuyển
 *   cùng nhau theo bước 1 px thay vì chữ tự trượt trong thuốc.
 * · Hệ số co giãn làm tròn theo bậc 0,01 — giữa hai bậc, chữ được vẽ ở
 *   đúng một tỉ lệ cố định nên không còn bắt lưới luân phiên; bước nhảy
 *   1% của chữ 12 px là 0,12 px, dưới ngưỡng nhận biết.
 */

export type LabelTransform = {
  /** Toạ độ màn hình đã làm tròn về điểm ảnh nguyên */
  x: number;
  y: number;
  /** Hệ số co giãn đã lượng tử hoá */
  scale: number;
};

/** Bậc lượng tử của hệ số co giãn nhãn. */
export const LABEL_SCALE_STEP = 0.01;

/**
 * Hệ số co giãn theo khoảng cách — cùng công thức drei dùng cho
 * `distanceFactor`, để cỡ nhãn không đổi so với trước khi thay cơ chế.
 */
export function labelScale(
  distanceFactor: number,
  fovDeg: number,
  distance: number,
): number {
  const vFov = (fovDeg * Math.PI) / 180;
  return distanceFactor / (2 * Math.tan(vFov / 2) * distance);
}

/** Lượng tử hoá hệ số co giãn; không bao giờ trả 0 (nhãn biến mất). */
export function quantizeLabelScale(
  scale: number,
  step: number = LABEL_SCALE_STEP,
): number {
  const quantized = Math.round(scale / step) * step;
  // Khử bụi số thực (0,8200000000000001) để chuỗi transform ổn định.
  return Math.max(step, Math.round(quantized * 10_000) / 10_000);
}

/** Làm tròn toạ độ màn hình về điểm ảnh nguyên. */
export function snapLabelPx(value: number): number {
  return Math.round(value);
}

export function labelTransform(
  screenX: number,
  screenY: number,
  scale: number,
): LabelTransform {
  return {
    x: snapLabelPx(screenX),
    y: snapLabelPx(screenY),
    scale: quantizeLabelScale(scale),
  };
}
