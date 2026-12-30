import "server-only";

import { prisma } from "@/lib/prisma";
import {
  buildHeadlineQuery,
  buildTierQueries,
  type SearchTierQueries,
} from "@/lib/search-query";
import {
  articleTypeFromDb,
  articleTypeToDb,
  readingBucketRange,
  type ArticleTypeSlug,
  type ReadingBucket,
} from "@/lib/article-type";

/**
 * Full-text search bằng Postgres — phương án dự phòng khi không có Meilisearch.
 *
 * Dùng cột `searchVector` (tsvector, GENERATED ALWAYS ... STORED) tạo trong
 * migration 20260901120000_article_search_vector, có GIN index.
 *
 * Nhờ vậy website chạy đủ chức năng trên Vercel mà không cần host thêm dịch vụ
 * nào. Meilisearch vẫn tốt hơn (chịu lỗi chính tả, facet, gợi ý tức thời), nên
 * nếu có nó thì `src/lib/search.ts` sẽ ưu tiên dùng.
 *
 * Khớp theo TẦNG (xem `buildTierQueries` ở search-query.ts): tôn trọng dấu
 * -> bỏ dấu nguyên từ -> nới tiền tố cho token dài. Mọi tầng đều AND theo
 * từng token — thiết kế cũ (mọi token gắn `:*` + tầng OR dự phòng) biến
 * "Hồ Ly" thành 96 kết quả đầu bảng toàn bài hố đen, vì `ho:*` khớp
 * hoạt/hoàn/hố, `den:*` khớp cả "đến", `ly:*` khớp "lý" trong "vật lý".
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
  articleType: ArticleTypeSlug;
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

/**
 * tsvector dựng tại chỗ từ văn bản GỐC (lexeme giữ dấu) — dùng cho tầng tôn
 * trọng dấu và các boost đúng dấu khi xếp hạng. Chỉ tính trên các dòng đã
 * lọt qua bộ lọc GIN của `searchVector` nên chi phí chấp nhận được (cùng
 * mẫu với matchVi/matchEn vốn đã dựng lại tsvector từng dòng).
 */
const ACCENTED_VECTOR = `(
  to_tsvector('simple',
    coalesce(a."title", '') || ' ' || coalesce(a."titleEn", '') || ' ' ||
    coalesce(a."summary", '') || ' ' || coalesce(a."summaryEn", '') || ' ' ||
    coalesce(a."seoKeywords", '') || ' ' ||
    coalesce(a."content", '') || ' ' || coalesce(a."contentEn", ''))
)`;

const ACCENTED_TITLE_VECTOR = `(
  to_tsvector('simple', coalesce(a."title", '') || ' ' || coalesce(a."titleEn", ''))
)`;

const FOLDED_TITLE_VECTOR = `(
  to_tsvector('simple',
    sciencepedia_unaccent(coalesce(a."title", '') || ' ' || coalesce(a."titleEn", '')))
)`;

export type PostgresSearchParams = {
  query: string;
  categorySlug?: string;
  /** Lọc loại bài (P2-2). */
  articleType?: ArticleTypeSlug;
  /** Lọc khoảng thời gian đọc (P2-2). */
  reading?: ReadingBucket;
  limit?: number;
  offset?: number;
  sort?: "relevance" | "newest" | "popular";
};

type Tier = "accented" | "folded" | "relaxed";

export async function searchPostgres(
  params: PostgresSearchParams,
): Promise<{ hits: SearchHitRow[]; total: number }> {
  const tiers = buildTierQueries(params.query);
  if (!tiers) return { hits: [], total: 0 };

  // Truy vấn headline riêng: chỉ mang dạng giữ dấu của token để ts_headline
  // bọc <mark> quanh đúng từ gốc (xem `search-query.ts`).
  const headlineQuery = buildHeadlineQuery(params.query) ?? tiers.foldedExact;

  // Tầng A — tôn trọng dấu: chỉ chạy khi truy vấn có token mang dấu.
  if (tiers.accentedAnd) {
    const accented = await runSearch(params, tiers, "accented", headlineQuery);
    if (accented.total > 0) return accented;
  }

  // Tầng B — bỏ dấu, khớp nguyên từ ("ho den" -> "hố đen").
  const folded = await runSearch(params, tiers, "folded", headlineQuery);
  if (folded.total > 0) return folded;

  // Tầng C — nới tiền tố cho token dài (vẫn AND). Bỏ qua nếu trùng tầng B.
  if (tiers.foldedRelaxed !== tiers.foldedExact) {
    return runSearch(params, tiers, "relaxed", headlineQuery);
  }
  return folded;
}

/**
 * Điều kiện WHERE cộng thêm của tầng A, sinh từ đúng các placeholder của
 * câu truy vấn đang dựng (hits và count dùng hai dãy tham số riêng):
 * mọi token có dấu phải khớp lexeme đúng dấu ở đâu đó trong bài, HOẶC cụm
 * bỏ dấu xuất hiện liền nhau trong tiêu đề (lối thoát cho chính tả cũ
 * kiểu "Sao Hoả" khi người dùng gõ "Sao Hỏa").
 */
function accentedTierCondition(
  tier: Tier,
  pAccented: string,
  pPhrase: string | null,
): string {
  if (tier !== "accented") return "";
  const phraseBranch = pPhrase
    ? ` OR (${FOLDED_TITLE_VECTOR} @@ to_tsquery('simple', ${pPhrase}))`
    : "";
  return `AND ((${ACCENTED_VECTOR} @@ to_tsquery('simple', ${pAccented}))${phraseBranch})`;
}

async function runSearch(
  {
    categorySlug,
    articleType,
    reading,
    limit = 20,
    offset = 0,
    sort = "relevance",
  }: PostgresSearchParams,
  tiers: SearchTierQueries,
  tier: Tier,
  headlineQuery: string,
): Promise<{ hits: SearchHitRow[]; total: number }> {
  const matchQuery =
    tier === "relaxed" ? tiers.foldedRelaxed : tiers.foldedExact;

  // ORDER BY được chọn từ danh sách cố định, không nội suy dữ liệu người dùng
  const orderBy =
    sort === "newest"
      ? `a."publishedAt" DESC NULLS LAST`
      : sort === "popular"
        ? `a."views" DESC`
        : `rank DESC, a."views" DESC`;

  // --- Câu hits: tự cấp placeholder theo thứ tự đẩy tham số ---
  const hitParams: unknown[] = [];
  const hp = (value: unknown) => {
    hitParams.push(value);
    return `$${hitParams.length}`;
  };
  const pMatch = hp(matchQuery);
  const pHeadline = hp(headlineQuery);
  const pRawAnd = hp(tiers.rawAnd);
  // Cụm tiêu đề được boost xếp hạng ở mọi tầng nên luôn cấp tham số khi có.
  const pPhrase = tiers.foldedTitlePhrase ? hp(tiers.foldedTitlePhrase) : null;
  // Tham số accentedAnd chỉ được SQL tham chiếu trong điều kiện tầng A —
  // chỉ cấp khi đang chạy tầng đó (pg báo lỗi nếu thừa tham số không dùng).
  const pAccented = tier === "accented" ? hp(tiers.accentedAnd) : "";
  const pLimit = hp(limit);
  const pOffset = hp(offset);
  const pCategory = categorySlug ? hp(categorySlug) : null;
  const pType = articleType ? hp(articleTypeToDb(articleType)) : null;
  const readingRange = reading ? readingBucketRange(reading) : null;
  const pReadMin = readingRange ? hp(readingRange.min) : null;
  const pReadMax =
    readingRange && readingRange.max !== null ? hp(readingRange.max) : null;

  const categoryFilter = pCategory
    ? `AND (c."slug" = ${pCategory} OR parent."slug" = ${pCategory})`
    : "";
  const typeFilter = pType ? `AND a."articleType"::text = ${pType}` : "";
  const readingFilter = pReadMin
    ? `AND a."readingTime" >= ${pReadMin}${pReadMax ? ` AND a."readingTime" <= ${pReadMax}` : ""}`
    : "";
  const tierFilter = accentedTierCondition(tier, pAccented, pPhrase);
  /* Dựng nhánh này theo việc CÓ cụm hay không, đừng viết `$n IS NOT NULL` trong SQL: driver `pg`
     (Cloudflare) gửi tham số không kèm kiểu, và Postgres không suy được kiểu từ `IS NOT NULL` —
     lỗi 42P08 làm hỏng mọi truy vấn từ hai chữ trở lên (phát hiện 2026-12-30). Engine nhị phân của
     Prisma gắn sẵn kiểu nên chạy ở máy không lộ ra. */
  const phraseBoost = pPhrase
    ? `+ CASE WHEN ${FOLDED_TITLE_VECTOR} @@ to_tsquery('simple', ${pPhrase}) THEN 6 ELSE 0 END`
    : "";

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
      a."articleType"::text AS "articleType",
      a."views",
      a."publishedAt",
      -- Headline chạy trên văn bản gốc CÓ DẤU (kiểm toán 2026-12-08, C2):
      -- bản cũ chạy trên sciencepedia_unaccent(summary) nên trích đoạn mất
      -- hết dấu tiếng Việt. Dạng không dấu chỉ còn dùng để KHỚP (cột
      -- searchVector + tsquery khớp chính), không còn để HIỂN THỊ. Truy vấn
      -- headline mang chỉ dạng giữ dấu của token — xem buildHeadlineQuery.
      -- Hai lớp replace lột ký hiệu Markdown in đậm/backtick khỏi trích
      -- đoạn: tóm tắt biên tập có chứa ký hiệu đó và nguyên văn từng lộ
      -- thẳng ra trang kết quả. Chỉ lột ở đầu vào của headline, dữ liệu gốc
      -- không đổi. MaxFragments=1: một đoạn liền mạch duy nhất, không ghép
      -- nhiều mẩu cách nhau bằng dấu ba chấm lên thẻ kết quả.
      ts_headline(
        'simple',
        replace(replace(coalesce(a."summary", ''), '**', ''), chr(96), ''),
        to_tsquery('simple', ${pHeadline}),
        'StartSel=<mark>, StopSel=</mark>, MaxWords=40, MinWords=15, ShortWord=2, MaxFragments=1, HighlightAll=FALSE'
      ) AS "headline",
      -- Cờ khớp theo ngôn ngữ (kiểm toán M3): vector gộp searchVector trộn
      -- cả hai ngôn ngữ nên không biết một hit nổi lên nhờ bản nào. Dựng
      -- lại tsvector riêng cho title+summary của từng ngôn ngữ (cùng hàm
      -- unaccent + cùng tsquery khớp chính) để tầng trên biết hit nào CHỈ
      -- khớp ở ngôn ngữ còn lại — các hit đó vẫn hiện nhưng bị đẩy sau và
      -- gắn chip VI/EN thay vì trộn thầm như trước.
      ((to_tsvector('simple', sciencepedia_unaccent(coalesce(a."title", ''))) ||
        to_tsvector('simple', sciencepedia_unaccent(coalesce(a."summary", ''))))
        @@ to_tsquery('simple', ${pMatch})) AS "matchVi",
      ((to_tsvector('simple', sciencepedia_unaccent(coalesce(a."titleEn", ''))) ||
        to_tsvector('simple', sciencepedia_unaccent(coalesce(a."summaryEn", ''))))
        @@ to_tsquery('simple', ${pMatch})) AS "matchEn",
      -- Hạng liên quan: ts_rank_cd (cover density) trên vector bỏ dấu có
      -- trọng số (tiêu đề A, tóm tắt B, thân D) + normalization 2, CỘNG các
      -- boost tường minh để thứ tự ưu tiên đọc được thay vì chôn trong một
      -- con số mật độ:
      --   +10 tiêu đề khớp ĐÚNG DẤU cả truy vấn (Hồ Ly thắng hố đen),
      --   +6  cụm bỏ dấu liền nhau trong tiêu đề ("Sao Hoả" cho "Sao Hỏa"),
      --   +4  thân bài khớp đúng dấu cả truy vấn.
      -- ts_rank_cd thuần từng được chọn vì nó đưa bài có cụm đúng ở tiêu đề
      -- lên đầu cho "Sao Hoa"; các boost giữ tính chất đó và thêm lớp đúng
      -- dấu mà vector bỏ dấu không phân biệt được.
      (ts_rank_cd(a."searchVector", to_tsquery('simple', ${pMatch}), 2)
        + CASE WHEN ${ACCENTED_TITLE_VECTOR} @@ to_tsquery('simple', ${pRawAnd})
               THEN 10 ELSE 0 END
        ${phraseBoost}
        + CASE WHEN ${ACCENTED_VECTOR} @@ to_tsquery('simple', ${pRawAnd})
               THEN 4 ELSE 0 END
      ) AS "rank"
    FROM "Article" a
    JOIN "Category" c ON c."id" = a."categoryId"
    LEFT JOIN "Category" parent ON parent."id" = c."parentId"
    WHERE a."status" = 'PUBLISHED'
      AND a."searchVector" @@ to_tsquery('simple', ${pMatch})
      ${tierFilter}
      ${categoryFilter}
      ${typeFilter}
      ${readingFilter}
    ORDER BY ${orderBy}
    LIMIT ${pLimit} OFFSET ${pOffset}
    `,
    ...hitParams,
  );

  // --- Câu đếm: dãy tham số riêng, cùng điều kiện khớp ---
  const countParams: unknown[] = [];
  const cp = (value: unknown) => {
    countParams.push(value);
    return `$${countParams.length}`;
  };
  const cMatch = cp(matchQuery);
  // Như câu hits: chỉ cấp các tham số điều kiện tầng A khi đang chạy tầng đó.
  const cAccented = tier === "accented" ? cp(tiers.accentedAnd) : "";
  const cPhrase =
    tier === "accented" && tiers.foldedTitlePhrase
      ? cp(tiers.foldedTitlePhrase)
      : null;
  const cCategory = categorySlug ? cp(categorySlug) : null;
  const cType = articleType ? cp(articleTypeToDb(articleType)) : null;
  const cReadMin = readingRange ? cp(readingRange.min) : null;
  const cReadMax =
    readingRange && readingRange.max !== null ? cp(readingRange.max) : null;

  const countRows = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
    `
    SELECT count(*)::bigint AS count
    FROM "Article" a
    JOIN "Category" c ON c."id" = a."categoryId"
    LEFT JOIN "Category" parent ON parent."id" = c."parentId"
    WHERE a."status" = 'PUBLISHED'
      AND a."searchVector" @@ to_tsquery('simple', ${cMatch})
      ${accentedTierCondition(tier, cAccented, cPhrase)}
      ${cCategory ? `AND (c."slug" = ${cCategory} OR parent."slug" = ${cCategory})` : ""}
      ${cType ? `AND a."articleType"::text = ${cType}` : ""}
      ${cReadMin ? `AND a."readingTime" >= ${cReadMin}${cReadMax ? ` AND a."readingTime" <= ${cReadMax}` : ""}` : ""}
    `,
    ...countParams,
  );

  return {
    hits: hits.map((hit) => ({
      ...hit,
      articleType: articleTypeFromDb(hit.articleType),
    })),
    total: Number(countRows[0]?.count ?? 0),
  };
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
