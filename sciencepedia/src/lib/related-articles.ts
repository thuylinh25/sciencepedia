/**
 * Chấm điểm liên quan giữa một mô hình Thế giới vi mô và bài viết đã xuất
 * bản (kiểm toán 2026-12-08, M7) — logic thuần, có test riêng; phần chạm
 * CSDL nằm ở `getRelatedArticlesForModel` trong `src/server/queries.ts`.
 *
 * Mỗi mô hình khai `articleMatch` (danh mục + thẻ) trong registry
 * `src/lib/micro-world.ts` — đó là phán đoán biên tập về chủ đề của
 * chính mô hình (vd bạch cầu → danh mục Miễn dịch), còn bài nào THẬT SỰ
 * khớp thì tính từ dữ liệu sống lúc truy vấn, không ghi cứng slug.
 */

/** Điều kiện khớp một mô hình khai: slug danh mục và/hoặc slug thẻ. */
export type ArticleMatchSpec = {
  categories: string[];
  tags: string[];
};

export type RelatedCandidate = {
  slug: string;
  views: number;
  categorySlug: string;
  tagSlugs: string[];
};

/**
 * Điểm liên quan: khớp danh mục = 2, mỗi thẻ khớp = 1. Danh mục nặng
 * hơn thẻ vì thẻ của kho bài khá rộng (vd thẻ "vi-sinh-vat" phần lớn là
 * bài về hệ vi sinh đường ruột — không phải bài liên quan tới bạch cầu).
 */
export function scoreRelated(
  candidate: RelatedCandidate,
  spec: ArticleMatchSpec,
): number {
  let score = 0;
  if (spec.categories.includes(candidate.categorySlug)) score += 2;
  for (const tag of candidate.tagSlugs) {
    if (spec.tags.includes(tag)) score += 1;
  }
  return score;
}

/**
 * Chọn tối đa `limit` bài "đọc thêm" cho một mô hình.
 *
 * Ngưỡng nhận: điểm ≥ 2 (khớp danh mục, hoặc khớp từ hai thẻ trở lên).
 * Ngoại lệ duy nhất: mô hình chỉ khai thẻ (không danh mục) thì khớp một
 * thẻ cũng tính — khi đó thẻ chính là chủ đề (vd "nao-bo" cho nơron).
 * Dưới ngưỡng thì trang KHÔNG hiện khối đọc thêm: thà không có còn hơn
 * gắn bài lạc đề. Thứ tự: điểm giảm dần, hoà thì bài nhiều lượt xem hơn
 * lên trước.
 */
export function pickRelated(
  candidates: RelatedCandidate[],
  spec: ArticleMatchSpec,
  limit = 3,
): RelatedCandidate[] {
  const tagOnly = spec.categories.length === 0;
  return candidates
    .map((candidate) => ({ candidate, score: scoreRelated(candidate, spec) }))
    .filter(({ score }) => score >= 2 || (tagOnly && score >= 1))
    .sort(
      (a, b) => b.score - a.score || b.candidate.views - a.candidate.views,
    )
    .slice(0, limit)
    .map(({ candidate }) => candidate);
}
