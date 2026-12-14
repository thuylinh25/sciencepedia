/**
 * Logic phím thuần cho mẫu "pill kính + ẩn giao diện" của các trang
 * nhập vai (bầu trời đêm, Ngân Hà, Vũ trụ, bản đồ bầu trời) — Linh
 * duyệt 2026-12-14 sau khi xem trang thiên văn cá nhân "Khám Phá Vũ
 * Trụ" của một bạn yêu thiên văn: điều khiển chính gom vào một pill
 * kính nổi ở đáy sân khấu, và nút "Ẩn giao diện" làm mờ mọi chrome
 * để còn lại cảnh sạch.
 *
 * Tách khỏi component để test được không cần DOM: component chỉ việc
 * dịch `KeyboardEvent` thành đầu vào này rồi thi hành hành động.
 */

export type ImmersiveKeyInput = {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  /** Đang gõ IME (tiếng Việt) — phím chữ lúc đó thuộc về bộ gõ. */
  isComposing?: boolean;
  /** Đích sự kiện là ô nhập/select/contentEditable. */
  targetIsEditable?: boolean;
};

export type ImmersiveKeyAction = "hide" | "show" | null;

/**
 * - `Escape`: chỉ có nghĩa khi chrome ĐANG ẩn (hiện lại). Chrome đang
 *   hiện thì trả `null` để các handler Escape sẵn có của trang (đóng
 *   lịch chọn ngày ở bầu trời đêm, đóng hộp thoại…) giữ nguyên quyền.
 * - `h`/`H`: luân phiên ẩn/hiện, trừ khi đang gõ chữ, đang gõ IME,
 *   hoặc kèm phím bổ trợ (Ctrl+H là lịch sử trình duyệt, không giành).
 */
export function immersiveKeyAction(
  input: ImmersiveKeyInput,
  hidden: boolean,
): ImmersiveKeyAction {
  if (input.key === "Escape") {
    return hidden ? "show" : null;
  }
  if (input.key !== "h" && input.key !== "H") return null;
  if (input.metaKey || input.ctrlKey || input.altKey) return null;
  if (input.isComposing || input.targetIsEditable) return null;
  return hidden ? "show" : "hide";
}

/** Đích sự kiện có phải chỗ người dùng đang gõ chữ hay không. */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(
    target.closest(
      "input, textarea, select, [contenteditable=''], [contenteditable='true']",
    ),
  );
}
