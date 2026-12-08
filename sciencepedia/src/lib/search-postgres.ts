import "server-only";

import { prisma } from "@/lib/prisma";
import {
  buildHeadlineQuery,
  toTsQueries,
} from "@/lib/search-query";

/**
 * Full-text search bằng Postgres — phương án dự phòng khi không có Meilisearch.
 *
 * Dùng cột `searchVector` (tsvector, GENERATED ALWAYS ... STORED) tạo trong
 * migration 20260901120000_article_search_vector, có GIN index.
 *
 * Nhờ vậy website chạy đủ chức năng trên Vercel mà không cần host thêm dịch vụ
 * nào. Meilisearch vẫn tốt hơn (chịu lỗi chính tả, facet, gợi ý tức thời), nên
 * nếu có nó thì `src/lib/search.ts` sẽ ưu tiên dùng.
 */

export type SearchHitRow = {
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
  views: number;
  publishedAt: Date | null;
  /** Đoạn tóm tắt đã bọc <mark> quanh từ khớp, do ts_headline sinh ra */
  headline: string | null;
  rank: number;
  /** Truy vấn có khớp trong title/summary tiếng Việt không (kiểm toán M3) */
  matchVi: boolean;
  /** Truy vấn có khớp trong titleEn/summaryEn không (kiểm toán M3) */
  matchEn: boolean;
};

/* Dựng tsquery nằm ở `@/lib/search-query` (module thuần, có test) — module
   này chỉ còn phần chạm CSDL. */

export type PostgresSearchParams = {
  query: string;
  categorySlug?: string;
  limit?: number;
  offset?: number;
  sort?: "relevance" | "newest" | "popular";
};

export async function searchPostgres(
  params: PostgresSearchParams,
): Promise<{ hits: SearchHitRow[]; total: number }> {
  const queries = toTsQueries(params.query);
  if (!queries) return { hits: [], total: 0 };

  // Truy vấn headline riêng: mang cả dạng có dấu của token để ts_headline
  // khớp được lexeme có dấu trong văn bản gốc (xem `search-query.ts`).
  const headlineQuery = buildHeadlineQuery(params.query) ?? queries.or;

  // Chính xác trước, phủ rộng sau — chỉ chạy lượt OR khi AND không ra gì
  const strict = await runSearch(queries.and, headlineQuery, params);
  if (strict.total > 0) return strict;

  return runSearch(queries.or, headlineQuery, params);
}

async function runSearch(
  tsQuery: string,
  headlineQuery: string,
  {
    categorySlug,
    limit = 20,
    offset = 0,
    sort = "relevance",
  }: PostgresSearchParams,
): Promise<{ hits: SearchHitRow[]; total: number }> {
  // ORDER BY được chọn từ danh sách cố định, không nội suy dữ liệu người dùng
  const orderBy =
    sort === "newest"
      ? `a."publishedAt" DESC NULLS LAST`
      : sort === "popular"
        ? `a."views" DESC`
        : `rank DESC, a."views" DESC`;

  const categoryFilter = categorySlug
    ? `AND (c."slug" = $5 OR parent."slug" = $5)`
    : "";

  const params: unknown[] = [tsQuery, headlineQuery, limit, offset];
  if (categorySlug) params.push(categorySlug);

  const hits = await prisma.$queryRawUnsafe<SearchHitRow[]>(
    `
    SELECT
      a."id",
      a."slug",
      a."title",
      a."titleEn",
      a."summary",
      a."summaryEn",
      c."slug"   AS "categorySlug",
      c."name"   AS "categoryName",
      c."nameEn" AS "categoryNameEn",
      a."coverImage",
      a."readingTime",
      a."views",
      a."publishedAt",
      -- Headline chạy trên văn bản gốc CÓ DẤU (kiểm toán 2026-12-08, C2):
      -- bản cũ chạy trên sciencepedia_unaccent(summary) nên trích đoạn mất
      -- hết dấu tiếng Việt. Dạng không dấu chỉ còn dùng để KHỚP (cột
      -- searchVector + tsquery $1), không còn để HIỂN THỊ. Truy vấn headline
      -- ($2) mang cả hai dạng token — xem buildHeadlineQuery ở search-query.
      -- Hai lớp replace lột ký hiệu Markdown in đậm/backtick khỏi trích
      -- đoạn: tóm tắt biên tập có chứa ký hiệu đó và nguyên văn từng lộ
      -- thẳng ra trang kết quả. Chỉ lột ở đầu vào của headline, dữ liệu gốc
      -- không đổi. MaxFragments=1: một đoạn liền mạch duy nhất, không ghép
      -- nhiều mẩu cách nhau bằng dấu ba chấm lên thẻ kết quả.
      ts_headline(
        'simple',
        replace(replace(coalesce(a."summary", ''), '**', ''), chr(96), ''),
        to_tsquery('simple', $2),
        'StartSel=<mark>, StopSel=</mark>, MaxWords=40, MinWords=15, ShortWord=2, MaxFragments=1, HighlightAll=FALSE'
      ) AS "headline",
      -- Cờ khớp theo ngôn ngữ (kiểm toán 2026-12-08, M3): vector gộp
      -- searchVector trộn cả hai ngôn ngữ nên không biết một hit nổi lên
      -- nhờ bản nào. Dựng lại tsvector riêng cho title+summary của từng
      -- ngôn ngữ (cùng hàm unaccent + cùng tsquery $1) để tầng trên biết
      -- hit nào CHỈ khớp ở ngôn ngữ còn lại — các hit đó vẫn hiện nhưng
      -- bị đẩy sau và gắn chip VI/EN thay vì trộn thầm như trước.
      ((to_tsvector('simple', sciencepedia_unaccent(coalesce(a."title", ''))) ||
        to_tsvector('simple', sciencepedia_unaccent(coalesce(a."summary", ''))))
        @@ to_tsquery('simple', $1)) AS "matchVi",
      ((to_tsvector('simple', sciencepedia_unaccent(coalesce(a."titleEn", ''))) ||
        to_tsvector('simple', sciencepedia_unaccent(coalesce(a."summaryEn", ''))))
        @@ to_tsquery('simple', $1)) AS "matchEn",
      -- ts_rank_cd (cover density) + normalization 2 (chia theo độ dài tài liệu).
      -- ts_rank thường cộng dồn mọi lần khớp, nên một bài dài nhắc "sao" và
      -- "hoa" rải rác hàng chục lần vượt lên trên bài có đúng "Sao Hoả" ở tiêu
      -- đề. Đã đo: chỉ ts_rank_cd đưa sao-hoa lên đầu cho truy vấn "Sao Hoa".
      ts_rank_cd(a."searchVector", to_tsquery('simple', $1), 2) AS "rank"
    FROM "Article" a
    JOIN "Category" c ON c."id" = a."categoryId"
    LEFT JOIN "Category" parent ON parent."id" = c."parentId"
    WHERE a."status" = 'PUBLISHED'
      AND a."searchVector" @@ to_tsquery('simple', $1)
      ${categoryFilter}
    ORDER BY ${orderBy}
    LIMIT $3 OFFSET $4
    `,
    ...params,
  );

  const countParams: unknown[] = [tsQuery];
  if (categorySlug) countParams.push(categorySlug);

  const countRows = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
    `
    SELECT count(*)::bigint AS count
    FROM "Article" a
    JOIN "Category" c ON c."id" = a."categoryId"
    LEFT JOIN "Category" parent ON parent."id" = c."parentId"
    WHERE a."status" = 'PUBLISHED'
      AND a."searchVector" @@ to_tsquery('simple', $1)
      ${categorySlug ? `AND (c."slug" = $2 OR parent."slug" = $2)` : ""}
    `,
    ...countParams,
  );

  return { hits, total: Number(countRows[0]?.count ?? 0) };
}

/** Kiểm tra cột searchVector đã tồn tại chưa — dùng cho /api/health. */
export async function isPostgresSearchReady(): Promise<boolean> {
  try {
    const rows = await prisma.$queryRaw<{ exists: boolean }[]>`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'Article' AND column_name = 'searchVector'
      ) AS "exists"
    `;
    return rows[0]?.exists ?? false;
  } catch {
    return false;
  }
}
