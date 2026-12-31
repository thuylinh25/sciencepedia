import "server-only";

import { searchArticles as searchMeili } from "@/lib/meili";
import {
  searchPostgres,
  type SearchHitRow,
} from "@/lib/search-postgres";
import { escapeHtml } from "@/lib/highlight";
import { plainSummary } from "@/lib/utils";
import { applyLocalePreference } from "@/lib/search-query";
import type { ArticleTypeSlug, ReadingBucket } from "@/lib/article-type";

/**
 * Một cửa duy nhất cho mọi tìm kiếm trong ứng dụng.
 *
 * Có `MEILISEARCH_HOST`  -> dùng Meilisearch (chịu lỗi chính tả, facet, nhanh hơn).
 * Không có, hoặc nó chết -> tự chuyển sang full-text search của Postgres.
 *
 * Nhờ lớp này mà website chạy đủ chức năng trên Vercel khi chưa host
 * Meilisearch ở đâu: chỉ cần bỏ trống MEILISEARCH_HOST.
 */

export type SearchBackend = "meilisearch" | "postgres" | "none";

export type UnifiedHit = {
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
  /** Tiêu đề đã bọc <mark>, đã thoát HTML — an toàn để render */
  titleHtml: string;
  /** Tóm tắt đã bọc <mark>, đã thoát HTML — an toàn để render */
  summaryHtml: string;
  /**
   * Ngôn ngữ mà truy vấn khớp trong title/summary (kiểm toán M3). Rỗng
   * khi hit chỉ khớp ở thân bài — không suy được ngôn ngữ, coi như trung
   * lập (không gắn chip, không bị đẩy xuống).
   */
  matchedLocales: ("vi" | "en")[];
  /**
   * Hit chỉ khớp ở ngôn ngữ KHÁC ngôn ngữ đang xem: vẫn hiển thị nhưng
   * gắn chip VI/EN và (ở thứ hạng relevance) xếp sau các hit khớp ở
   * ngôn ngữ đang xem. Chỉ tính khi caller truyền `locale`.
   */
  otherLanguageOnly: boolean;
};

export type UnifiedSearchResult = {
  hits: UnifiedHit[];
  total: number;
  backend: SearchBackend;
};

export function meiliConfigured() {
  return Boolean(process.env.MEILISEARCH_HOST);
}

/**
 * ts_headline của Postgres trả về chuỗi đã chèn <mark>. Không được đưa thẳng
 * vào dangerouslySetInnerHTML: phần văn bản quanh nó là nội dung biên tập viên
 * nhập. Thoát toàn bộ HTML rồi khôi phục đúng cặp <mark> — cùng cách xử lý
 * highlight của Meilisearch trong src/lib/highlight.ts.
 */
function safeHighlight(raw: string | null, fallback: string): string {
  if (!raw) return escapeHtml(fallback);
  return escapeHtml(raw)
    .replace(/&lt;mark&gt;/g, "<mark>")
    .replace(/&lt;\/mark&gt;/g, "</mark>");
}

function fromPostgres(row: SearchHitRow): UnifiedHit {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    titleEn: row.titleEn,
    // Gỡ Markdown nội dòng ngay tại nguồn: cả snippet (summaryHtml), bản tiếng
    // Anh (summaryEn) lẫn palette lệnh (/api/search) đều in summary dạng chữ.
    summary: plainSummary(row.summary),
    summaryEn: row.summaryEn ? plainSummary(row.summaryEn) : null,
    categorySlug: row.categorySlug,
    categoryName: row.categoryName,
    categoryNameEn: row.categoryNameEn,
    coverImage: row.coverImage,
    readingTime: row.readingTime,
    articleType: row.articleType,
    views: row.views,
    publishedAt: row.publishedAt ? row.publishedAt.getTime() : null,
    // Postgres chỉ highlight phần summary; tiêu đề để nguyên. plainSummary gỡ
    // `**` còn sót trong đoạn ts_headline nhưng KHÔNG đụng thẻ <mark>.
    titleHtml: escapeHtml(row.title),
    summaryHtml: safeHighlight(
      row.headline ? plainSummary(row.headline) : null,
      plainSummary(row.summary),
    ),
    matchedLocales: [
      ...(row.matchVi ? ["vi" as const] : []),
      ...(row.matchEn ? ["en" as const] : []),
    ],
    otherLanguageOnly: false,
  };
}

type MeiliHit = {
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
  /** Index cũ (trước P2-2) chưa có trường này — mặc định concept. */
  articleType?: ArticleTypeSlug;
  views: number;
  publishedAt: number | null;
  _formatted?: {
    title?: string;
    titleEn?: string;
    summary?: string;
    summaryEn?: string;
  };
};

function fromMeili(hit: MeiliHit): UnifiedHit {
  return {
    id: hit.id,
    slug: hit.slug,
    title: hit.title,
    titleEn: hit.titleEn,
    summary: plainSummary(hit.summary),
    summaryEn: hit.summaryEn ? plainSummary(hit.summaryEn) : null,
    categorySlug: hit.categorySlug,
    categoryName: hit.categoryName,
    categoryNameEn: hit.categoryNameEn,
    coverImage: hit.coverImage,
    readingTime: hit.readingTime,
    articleType: hit.articleType ?? "concept",
    views: hit.views,
    publishedAt: hit.publishedAt,
    titleHtml: safeHighlight(hit._formatted?.title ?? null, hit.title),
    summaryHtml: safeHighlight(
      hit._formatted?.summary ? plainSummary(hit._formatted.summary) : null,
      plainSummary(hit.summary),
    ),
    // Meilisearch highlight trường nào thì trường đó có <mark> trong
    // _formatted — suy ra ngôn ngữ khớp từ đó. Lưu ý: toDocument sao
    // title/summary tiếng Việt sang trường En khi bài chưa có bản dịch,
    // nên bài VI-only có thể bị tính là khớp cả "en" ở backend này; cờ
    // khớp theo ngôn ngữ chuẩn xác ở backend Postgres (titleEn NULL).
    matchedLocales: [
      ...(hit._formatted?.title?.includes("<mark>") ||
      hit._formatted?.summary?.includes("<mark>")
        ? ["vi" as const]
        : []),
      ...(hit._formatted?.titleEn?.includes("<mark>") ||
      hit._formatted?.summaryEn?.includes("<mark>")
        ? ["en" as const]
        : []),
    ],
    otherLanguageOnly: false,
  };
}

export type SearchInput = {
  query: string;
  categorySlug?: string;
  /** Lọc loại bài (P2-2), cả hai backend. */
  articleType?: ArticleTypeSlug;
  /** Lọc khoảng thời gian đọc (P2-2), cả hai backend. */
  reading?: ReadingBucket;
  limit?: number;
  offset?: number;
  sort?: "relevance" | "newest" | "popular";
  /**
   * Ngôn ngữ đang xem (kiểm toán M3). Có truyền: hit chỉ khớp ở ngôn ngữ
   * còn lại bị đánh dấu `otherLanguageOnly` và — với sort relevance —
   * xếp sau các hit khớp ở ngôn ngữ này (ổn định trong từng nhóm, trong
   * phạm vi trang kết quả đã lấy). Không truyền: hành vi cũ.
   */
  locale?: "vi" | "en";
};

export async function search({
  query,
  categorySlug,
  articleType,
  reading,
  limit = 20,
  offset = 0,
  sort = "relevance",
  locale,
}: SearchInput): Promise<UnifiedSearchResult> {
  if (query.trim().length < 2) {
    return { hits: [], total: 0, backend: meiliConfigured() ? "meilisearch" : "postgres" };
  }

  if (meiliConfigured()) {
    try {
      const result = await searchMeili({
        q: query,
        category: categorySlug,
        articleType,
        reading,
        limit,
        offset,
        sort,
      });

      return {
        hits: applyLocalePreference(
          (result.hits as unknown as MeiliHit[]).map(fromMeili),
          locale,
          sort,
        ),
        total: result.estimatedTotalHits ?? result.hits.length,
        backend: "meilisearch",
      };
    } catch (error) {
      // Meilisearch chết thì hạ xuống Postgres thay vì trả trang trắng
      console.warn(
        "[search] Meilisearch không phản hồi, dùng Postgres:",
        (error as Error).message,
      );
    }
  }

  try {
    const result = await searchPostgres({
      query,
      categorySlug,
      articleType,
      reading,
      limit,
      offset,
      sort,
    });
    return {
      hits: applyLocalePreference(result.hits.map(fromPostgres), locale, sort),
      total: result.total,
      backend: "postgres",
    };
  } catch (error) {
    console.error("[search] Postgres cũng thất bại:", error);
    return { hits: [], total: 0, backend: "none" };
  }
}

