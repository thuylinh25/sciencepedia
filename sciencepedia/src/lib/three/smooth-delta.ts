/**
 * Delta đã kẹp và làm mượt cho chuyển động quay của cảnh 3D — bản cài
 * đặt duy nhất (kiểm toán §14 P2-3; trước đây Hệ Mặt Trời giữ một bản
 * sao trong `components/solar/scene-shared.ts` và Ngân Hà/Vũ Trụ dùng
 * bản ở đây).
 *
 * Delta thô của R3F là thời gian thật giữa hai khung hình, nhịp khung
 * hình trên máy thật không đều — một khung 8 ms rồi một khung 33 ms
 * khiến góc quay tiến bước ngắn rồi bước dài luân phiên, vật thể và
 * nhãn HTML neo theo nó trông như rung lắc (Linh báo nhãn hành tinh
 * Hệ Mặt Trời và nhãn "208 Mly" ở trang Vũ trụ, 2026-12-14). Hai lớp
 * chữa:
 *
 * · Kẹp ở 1/30 s: khựng dài (chuyển tab quay lại, GC) chỉ làm mô
 *   phỏng chậm lại một nhịp thay vì nhảy cóc. Dưới 30 fps bền vững mô
 *   phỏng chạy chậm hơn thời gian thật — đánh đổi chuẩn của mọi vòng
 *   lặp game.
 * · Trung bình trượt mũ (α = 0,15): bước góc mỗi khung gần đều nhau
 *   trong khi tốc độ trung bình giữ nguyên vì EMA hội tụ về delta
 *   trung bình.
 *
 * Mỗi họ cảnh tạo MỘT instance riêng bằng `createSmoothDelta()`:
 * hành trình thu phóng gắn cả cảnh Mặt Trời lẫn Ngân Hà/Vũ Trụ, và
 * các đồng hồ `elapsedTime` khác nhau không được ghi chung một biến
 * EMA. Trong một instance, trạng thái khoá theo `elapsedTime` nên mọi
 * `useFrame` trong cùng một khung nhận cùng một delta đã mượt.
 */
export type SmoothDelta = (delta: number, elapsedTime: number) => number;

export function createSmoothDelta(): SmoothDelta {
  let lastElapsed = -1;
  let smoothedDelta = 1 / 60;
  return (delta, elapsedTime) => {
    if (elapsedTime === lastElapsed) return smoothedDelta;
    lastElapsed = elapsedTime;
    const clamped = Math.min(delta, 1 / 30);
    smoothedDelta += (clamped - smoothedDelta) * 0.15;
    return smoothedDelta;
  };
}
