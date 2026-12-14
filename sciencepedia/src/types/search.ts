/**
 * Kết quả tìm kiếm trả về từ /api/search.
 *
 * Hình dạng này do `src/lib/search.ts` chuẩn hoá, giống nhau bất kể backend là
 * Meilisearch hay Postgres — phía client không cần biết đang dùng cái nào.
 */
import type { ArticleTypeSlug } from "@/lib/article-type";

export type SearchHit = {
  id: string;
  slug: string;
  title: string;
  titleEn: string | null;
  summary: string;
  summaryEn: string | null;
  categorySlug: string;
  categoryName: string;
  categoryNameEn: string;
  coverImage: string | null;
  readingTime: number;
  articleType: ArticleTypeSlug;
  views: number;
  publishedAt: number | null;
  /** Đã thoát HTML, chỉ còn lại thẻ <mark> — an toàn để render */
  titleHtml: string;
  summaryHtml: string;
  /** Ngôn ngữ khớp trong title/summary (M3); rỗng = chỉ khớp ở thân bài */
  matchedLocales: ("vi" | "en")[];
  /** Chỉ khớp ở ngôn ngữ khác ngôn ngữ đang xem — UI gắn chip VI/EN */
  otherLanguageOnly: boolean;
};
