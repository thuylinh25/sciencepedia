/**
 * Thẻ trùng slug danh mục (kiểm toán kiến trúc 2026-12-14, P2-2).
 *
 * Bốn thẻ seed trùng đúng slug của một danh mục thật — `vat-ly` (lĩnh
 * vực gốc), `vu-tru-hoc` (con của Vũ trụ), `tien-hoa` (con của Sinh
 * học), `co-the-nguoi` (con của Sức khoẻ) — nên cùng một chủ đề có hai
 * cửa vào song song (`/tags/vat-ly` cạnh `/categories/vat-ly`) và bài
 * gắn thẻ không hiện ở trang danh mục tương ứng. Danh mục là trục
 * chính; thẻ trùng phải biến mất.
 *
 * Ba lớp xử lý, không lớp nào tự ghi CSDL production:
 *  1. Seed không còn tạo bốn thẻ này và không gắn chúng vào bài seed.
 *  2. Tầng query lọc thẻ trùng slug danh mục khỏi mọi danh sách thẻ
 *     hiển thị (hàm dưới đây) — trang vẫn đúng ngay cả trước khi dọn DB.
 *  3. `scripts/cleanup-duplicate-tags.ts` (chạy khô mặc định, `--write`
 *     mới ghi) gỡ hàng ArticleTag + Tag khỏi CSDL khi chủ kho chạy.
 */

export const DUPLICATE_CATEGORY_TAG_SLUGS = [
  "vat-ly",
  "vu-tru-hoc",
  "tien-hoa",
  "co-the-nguoi",
] as const;

/**
 * Lọc thẻ mà slug trùng một slug danh mục đang tồn tại. Nhận danh sách
 * slug danh mục từ CSDL thay vì ghim bốn slug ở trên: danh mục mới tạo
 * sau này mà trùng thẻ cũ cũng tự bị lọc, không cần sửa code.
 */
export function withoutCategoryDuplicateTags<T extends { slug: string }>(
  tags: readonly T[],
  categorySlugs: Iterable<string>,
): T[] {
  const categories = new Set(categorySlugs);
  return tags.filter((tag) => !categories.has(tag.slug));
}
