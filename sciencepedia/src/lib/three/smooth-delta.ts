/**
 * Delta đã kẹp và làm mượt cho chuyển động quay của cảnh 3D.
 *
 * Cùng cơ chế với `smoothDelta` trong `components/solar/scene-shared.ts`
 * (sửa rung lắc hành tinh Hệ Mặt Trời, PR #388): delta thô của R3F là
 * thời gian thật giữa hai khung hình, nhịp khung hình trên máy thật
 * không đều — một khung 8 ms rồi một khung 33 ms khiến góc quay tiến
 * bước ngắn rồi bước dài luân phiên, nhãn HTML neo theo vật thể trông
 * như rung lắc lên xuống (Linh báo nhãn "208 Mly" ở trang Vũ trụ
 * 2026-12-14). Kẹp ở 1/30 s chống nhảy cóc sau khựng dài; trung bình
 * trượt mũ (α = 0,15) làm bước góc mỗi khung gần đều nhau trong khi
 * tốc độ trung bình giữ nguyên.
 *
 * Bản sao riêng thay vì nhập từ scene-shared: Hệ Mặt Trời đang có đợt
 * sửa song song, và hành trình thu phóng gắn cả cảnh Mặt Trời lẫn cảnh
 * Vũ trụ — trạng thái EMA riêng cho từng họ cảnh tránh hai đồng hồ
 * khác nhau cùng ghi vào một biến module. Khi đợt Mặt Trời xong nên
 * gộp hai bản về đây.
 *
 * Trạng thái khoá theo `elapsedTime`: mọi `useFrame` trong cùng một
 * khung nhận cùng một delta đã mượt.
 */
let lastElapsed = -1;
let smoothedDelta = 1 / 60;

export function smoothDelta(delta: number, elapsedTime: number): number {
  if (elapsedTime === lastElapsed) return smoothedDelta;
  lastElapsed = elapsedTime;
  const clamped = Math.min(delta, 1 / 30);
  smoothedDelta += (clamped - smoothedDelta) * 0.15;
  return smoothedDelta;
}
