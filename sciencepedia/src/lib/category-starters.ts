/**
 * Chọn bài "Bắt đầu từ đây" cho trang lĩnh vực (audit P2-1).
 *
 * Không tuyển chọn tay bằng slug chép trong code: slug chép tay là danh
 * sách thứ hai phải bảo trì, và bài bị gỡ/đổi slug sẽ để lại liên kết
 * chết lặng lẽ — đúng bệnh kiểm toán đã chỉ ở các danh mục khác. Thay
 * vào đó khối này suy từ chính dữ liệu biên tập đã có:
 *
 *  1. Bài `featured` trong lĩnh vực (kể cả danh mục con) trước — đó là
 *     phán đoán "bài mở đầu tốt" của biên tập, đã ghi trong DB.
 *  2. Thiếu thì lấp bằng bài được đọc nhiều nhất còn lại trong lĩnh
 *     vực (tie-break ngày xuất bản ở tầng query, xem cảnh báo `views`
 *     trong `server/queries.ts`).
 *
 * Hàm thuần, không chạm DB, để khoá bằng test: trùng bài giữa hai
 * nguồn chỉ hiện một lần, thứ tự featured luôn đứng trước popular,
 * và không bao giờ trả quá `take` bài.
 */
export function pickCategoryStarters<T extends { id: string }>(
  featured: readonly T[],
  popular: readonly T[],
  take = 4,
): T[] {
  const seen = new Set<string>();
  const picked: T[] = [];

  for (const article of [...featured, ...popular]) {
    if (picked.length >= take) break;
    if (seen.has(article.id)) continue;
    seen.add(article.id);
    picked.push(article);
  }

  return picked;
}
