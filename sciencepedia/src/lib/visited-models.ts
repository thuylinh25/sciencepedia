/**
 * Mô hình vi mô người xem đã mở — chỉ nằm ở localStorage của người xem,
 * không tài khoản, không máy chủ (cùng khuôn với `climate/birth-year.ts`).
 *
 * Đây là dữ liệu DẪN ĐƯỜNG (audit H5): hub hiện bộ đếm thụ động "Đã khám
 * phá X/32 mô hình" và dấu đã-xem trên thẻ. Không điểm số, không huy
 * hiệu, không phần thưởng — đúng ràng buộc chủ sở hữu đã chốt khi gỡ
 * chế độ học tập của Bảng tuần hoàn và huy hiệu của Earth Climate.
 */

const KEY = "micro-world-visited";

export function loadVisitedModels(): string[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === "string");
  } catch {
    return [];
  }
}

export function markModelVisited(modelId: string): void {
  try {
    const current = loadVisitedModels();
    if (current.includes(modelId)) return;
    window.localStorage.setItem(KEY, JSON.stringify([...current, modelId]));
  } catch {
    // localStorage bị chặn thì dấu đã-xem chỉ mất — chấp nhận được
  }
}
