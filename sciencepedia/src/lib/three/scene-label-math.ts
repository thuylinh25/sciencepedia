/**
 * Toán định vị nhãn HTML trong cảnh 3D — bản cài đặt duy nhất.
 *
 * ## Lịch sử lỗi rung chữ, ba vòng
 *
 * 1. drei `<Html distanceFactor>`: vị trí và hệ số co giãn đều là số thực
 *    liên tục, đổi mỗi khung hình theo khoảng cách tới camera. Chữ nhỏ
 *    (11–12 px) bị vẽ lại ở tỉ lệ phân số khác nhau từng khung — nét chữ
 *    "bắt" lưới điểm ảnh ở hàng khác nhau luân phiên, mắt thấy chữ nhảy
 *    lên xuống trong khi viên thuốc vẫn trôi mượt. Linh báo ở Hệ Mặt Trời
 *    và Vũ Trụ (2026-12-14), Ngân Hà (2026-12-15).
 * 2. Lượng tử hoá vị trí về điểm ảnh nguyên + tỉ lệ theo bậc 0,01
 *    (PR #442): hết bắt lưới luân phiên nhưng sinh lỗi mới — neo trôi
 *    ~4,4 px/s ở góc mặc định Ngân Hà nên nhãn đứng yên ~14 khung rồi
 *    nhảy 1 px, trong khi thiên hà phía sau trôi mượt dưới điểm ảnh.
 *    Chênh lệch nhịp đó đọc thành "rung lắc" (Linh báo lại 2026-12-15),
 *    cộng thêm bước tỉ lệ 0,01 mỗi ~3 giây làm chữ phình/xẹp 1%.
 * 3. Bản này: nhãn CỠ MÀN HÌNH CỐ ĐỊNH, vị trí liên tục dưới điểm ảnh.
 *    Tỉ lệ không bao giờ đổi nên chữ được raster đúng một lần; mỗi khung
 *    chỉ còn phép tịnh tiến của một lớp đã raster, trình duyệt hợp thành
 *    mượt như chính cảnh WebGL. Đây đúng cơ chế của Reaction Lab và DNA —
 *    hai cảnh chưa từng bị báo rung.
 *
 * Đánh đổi có chủ ý: phóng to/thu nhỏ không còn làm nhãn to/nhỏ theo.
 * Đổi lại nhãn đọc được ở mọi tầm (trước đây ở mobile Ngân Hà tỉ lệ rơi
 * xuống ~0,33, chữ còn ~4 px) và không phình nuốt cảnh khi bay lại gần.
 * Cỡ cố định của từng nhóm nhãn được chọn khớp cỡ cũ ở góc nhìn mặc định.
 */

export type LabelTranslate = {
  /** Toạ độ màn hình liên tục, làm tròn 2 chữ số để chuỗi transform ổn định */
  x: number;
  y: number;
};

/**
 * Vị trí nhãn trên màn hình: giữ nguyên phần phân số điểm ảnh.
 * Làm tròn về điểm ảnh nguyên chính là lỗi vòng 2 ở trên — đừng đưa lại.
 */
export function labelTranslate(
  screenX: number,
  screenY: number,
): LabelTranslate {
  return {
    x: Math.round(screenX * 100) / 100,
    y: Math.round(screenY * 100) / 100,
  };
}
