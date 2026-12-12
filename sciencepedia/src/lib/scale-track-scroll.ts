/**
 * Toán cuộn của rãnh Hành trình kích thước trên điện thoại.
 *
 * Bản v2 đầu tiên đệm hai đầu rãnh đúng nửa khung để trạm đầu/cuối cũng
 * snap được vào giữa. Ảnh chụp điện thoại thật 2026-12-12 cho thấy cái
 * giá: trạm Nguyên tử nằm giữa thẻ, nửa trái là khoảng trống chết và
 * hành trình không còn đọc từ mép trái. Rãnh nay KHÔNG đệm đầu/cuối:
 * trạm đầu sát mép trái ở `scrollLeft = 0`, trạm cuối sát mép phải ở
 * `scrollLeft` tối đa.
 *
 * Để cả 8 trạm vẫn lần lượt thành trạm active (thay vì chỉ những trạm
 * căn giữa được), các điểm snap được chia đều trên đúng quãng cuộn thật
 * bằng `scroll-margin-left` theo đơn vị container (`cqw`) trong
 * component. Hàm ở đây là cùng một phép chia ở dạng số thuần để test
 * khoá được: điểm snap của trạm i là i/(n−1) của quãng cuộn tối đa, và
 * trạm active là trạm có điểm snap gần vị trí cuộn nhất.
 */

/** Quãng cuộn ngang tối đa của rãnh (px), không âm. */
export function scaleTrackMaxScroll(
  clientWidth: number,
  scrollWidth: number,
): number {
  return Math.max(0, scrollWidth - clientWidth);
}

/**
 * Điểm snap (`scrollLeft` đích) của một trạm: chia đều quãng cuộn thật,
 * trạm đầu ở 0 và trạm cuối ở đúng quãng cuộn tối đa — không khoảng
 * trống chết ở hai đầu.
 */
export function scaleStationSnapTarget(
  index: number,
  stationCount: number,
  clientWidth: number,
  scrollWidth: number,
): number {
  if (stationCount <= 1) return 0;
  const clamped = Math.min(stationCount - 1, Math.max(0, index));
  return (
    (clamped / (stationCount - 1)) *
    scaleTrackMaxScroll(clientWidth, scrollWidth)
  );
}

/**
 * Trạm active theo vị trí cuộn: trạm có điểm snap gần nhất. Ở hai đầu
 * quãng cuộn đáp án luôn là trạm đầu/cuối, khớp với việc chúng sát mép
 * trái/phải của rãnh.
 */
export function activeScaleStationIndex(
  scrollLeft: number,
  clientWidth: number,
  scrollWidth: number,
  stationCount: number,
): number {
  if (stationCount <= 1) return 0;
  const maxScroll = scaleTrackMaxScroll(clientWidth, scrollWidth);
  if (maxScroll <= 0) return 0;
  const progress = Math.min(1, Math.max(0, scrollLeft / maxScroll));
  return Math.round(progress * (stationCount - 1));
}
