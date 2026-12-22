/**
 * Tự chữa lỗi chunk cũ sau deploy — MỘT bản duy nhất cho mọi error boundary.
 *
 * Lỗi tải chunk: mã của trang đã đổi kể từ lúc tab này mở. Trình duyệt giữ
 * HTML cũ trong cache (tab sống lâu, nhiều lượt deploy trong ngày), HTML ấy
 * trỏ tới các tệp JS mang hash cũ, và bản deploy mới không còn tệp nào mang
 * hash đó. `reset()` của error boundary không cứu được: nó dựng lại cây
 * React bằng đúng những tệp JS đã không tải được. Phải nạp lại trang để lấy
 * HTML mới kèm hash mới.
 *
 * Hai boundary cùng cần logic này: `route-error.tsx` (lỗi cấp route) và
 * `global-error.tsx` (lỗi ở root layout — đúng chỗ chunk của layout hỏng,
 * và là màn hình người dùng gặp ngày 22/12/2026 khi Atlas báo lỗi mà bấm
 * "Thử lại" vẫn lỗi). Hai bản sao sẽ lệch nhau đúng ở chỗ khó kiểm chứng
 * nhất (sau deploy), nên logic nằm ở đây, cả hai cùng gọi.
 */

/**
 * Cờ "đã tự tải lại một lần trong phiên này".
 *
 * Một cờ cho cả phiên, không phải một cờ cho mỗi lỗi: nếu lỗi không phải do
 * chunk cũ thì lần tải lại thứ hai cũng hỏng y hệt, và vòng lặp tải lại là
 * thứ tệ hơn hẳn một màn hình báo lỗi đứng yên. Đổi lại, lỗi chunk thứ hai
 * trong cùng một phiên sẽ không được tự chữa — người dùng còn nút "Thử lại",
 * và nút đó ở cả hai boundary đều nạp lại trang thật khi lỗi là chunk.
 */
const RELOAD_FLAG = "sciencepedia:chunk-reloaded";

/**
 * Nhận diện bằng cả `name` lẫn `message` vì mỗi trình duyệt đặt một kiểu:
 * Chrome ném `ChunkLoadError`, Safari nói "Importing a module script failed",
 * Firefox nói "error loading dynamically imported module".
 */
export function isChunkError(error: Error): boolean {
  if (error.name === "ChunkLoadError") return true;

  return /loading chunk|loading css chunk|dynamically imported module|module script failed/i.test(
    error.message,
  );
}

/**
 * Nếu `error` là lỗi chunk và phiên này chưa tự tải lại lần nào thì ghi cờ
 * rồi nạp lại trang, trả `true`. Mọi trường hợp còn lại trả `false` và không
 * động vào trang.
 */
export function reloadOnceForChunkError(error: Error): boolean {
  if (!isChunkError(error)) return false;

  try {
    if (sessionStorage.getItem(RELOAD_FLAG)) return false;
    sessionStorage.setItem(RELOAD_FLAG, "1");
  } catch {
    // Chặn cookie/lưu trữ thì không có chỗ ghi cờ, mà không có cờ thì không
    // bảo đảm được là chỉ tải lại một lần. Thà không tự chữa còn hơn quay
    // vòng vô hạn.
    return false;
  }

  window.location.reload();
  return true;
}
