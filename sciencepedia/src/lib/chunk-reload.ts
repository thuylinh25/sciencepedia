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

/** Lúc tự tải lại gần nhất (ms), giữ theo phiên. */
const RELOAD_FLAG = "sciencepedia:chunk-reloaded";

/**
 * Hai lượt tự tải lại phải cách nhau ít nhất chừng này. Lỗi không phải do chunk
 * cũ thì hỏng lại ngay sau vài giây và dừng ở màn hình lỗi, không quay vòng.
 * Trước 2026-12-28 là một lần cho cả phiên: ngày deploy nhiều lần, lần hỏng thứ
 * hai không còn được tự chữa.
 */
const RELOAD_GAP_MS = 60_000;

/** Tham số làm khoá đệm edge khác đi; gỡ khỏi thanh địa chỉ ngay khi trang chạy. */
const FRESH_PARAM = "lam-moi";

/** Tải lại thường vẫn nhận đúng HTML cũ từ đệm edge; thêm tham số thì nhận bản mới. */
export function freshUrl(href: string, now: number): string {
  const url = new URL(href);
  url.searchParams.set(FRESH_PARAM, now.toString(36));
  return url.toString();
}

export function withoutFreshParam(href: string): string {
  const url = new URL(href);
  url.searchParams.delete(FRESH_PARAM);
  return url.toString();
}

/** Nạp lại trang bằng HTML mới nhất. */
export function reloadFresh(): void {
  window.location.replace(freshUrl(window.location.href, Date.now()));
}

/** Gọi một lần khi trang chạy được: trả địa chỉ về dạng sạch. */
export function clearFreshParam(): void {
  const { href } = window.location;
  const clean = withoutFreshParam(href);
  if (clean !== href) window.history.replaceState(window.history.state, "", clean);
}

/** Đã đủ lâu kể từ lần tự tải lại trước chưa. */
export function mayReload(last: string | null, now: number): boolean {
  const at = Number(last);
  return !last || !Number.isFinite(at) || now - at > RELOAD_GAP_MS;
}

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
 * Nếu `error` là lỗi chunk và chưa tự tải lại trong một phút qua thì ghi giờ
 * rồi nạp lại trang, trả `true`. Mọi trường hợp còn lại trả `false` và không
 * động vào trang.
 */
export function reloadOnceForChunkError(error: Error): boolean {
  if (!isChunkError(error)) return false;

  try {
    const now = Date.now();
    if (!mayReload(sessionStorage.getItem(RELOAD_FLAG), now)) return false;
    sessionStorage.setItem(RELOAD_FLAG, String(now));
  } catch {
    // Chặn cookie/lưu trữ thì không có chỗ ghi cờ, mà không có cờ thì không
    // bảo đảm được là chỉ tải lại một lần. Thà không tự chữa còn hơn quay
    // vòng vô hạn.
    return false;
  }

  reloadFresh();
  return true;
}
