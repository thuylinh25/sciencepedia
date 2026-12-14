/**
 * Phím tắt mở hộp tìm nhanh ⌘K / Ctrl+K (kiểm toán kiến trúc
 * 2026-12-14, P1-8: khôi phục bảng lệnh đã chết).
 *
 * Thuần, không chạm DOM — `SearchCommandMount` gắn listener thật và
 * hỏi hàm này. Chỉ nhận đúng tổ hợp ⌘K hoặc Ctrl+K: thêm Shift/Alt
 * là phím tắt của trình duyệt/hệ điều hành khác, không cướp.
 */
export type ShortcutEventLike = {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
};

export function isSearchCommandShortcut(event: ShortcutEventLike): boolean {
  if (event.altKey || event.shiftKey) return false;
  if (!event.metaKey && !event.ctrlKey) return false;
  return event.key.toLowerCase() === "k";
}
