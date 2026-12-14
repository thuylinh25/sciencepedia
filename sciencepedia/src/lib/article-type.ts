/**
 * Loại bài (kiểm toán kiến trúc 2026-12-14, P2-2) — logic thuần, có test.
 *
 * Năm loại lấy đúng từ mục 7.2 của bản kiểm toán (khái niệm / hồ sơ /
 * hiện tượng / phương pháp / tin sự kiện), không bịa thêm: kho bài hiện
 * tại gồm bài nền giải thích khái niệm, hồ sơ thiên thể/đối tượng, bài
 * hiện tượng, bài phương pháp/công nghệ (CRISPR…) và bài feed tin sự
 * kiện. Loại bài phân biệt bài nền với bài tin — đúng vết nứt lịch sử
 * của kho — còn độ khó KHÔNG gán tay ở đây (kiểm toán: suy từ độ sâu
 * tiên quyết khi làm).
 *
 * Giá trị URL dùng chữ thường (`?type=concept`), giá trị CSDL là enum
 * Prisma viết hoa (`CONCEPT`). Hai dạng chỉ chuyển qua hai hàm dưới đây
 * để không nơi nào tự chế phép biến đổi thứ ba.
 */

export const ARTICLE_TYPES = [
  "concept",
  "profile",
  "phenomenon",
  "method",
  "news",
] as const;

export type ArticleTypeSlug = (typeof ARTICLE_TYPES)[number];

/** Dạng enum trong CSDL (Prisma `ArticleType`). */
export type ArticleTypeDb =
  | "CONCEPT"
  | "PROFILE"
  | "PHENOMENON"
  | "METHOD"
  | "NEWS";

const DB_BY_SLUG: Record<ArticleTypeSlug, ArticleTypeDb> = {
  concept: "CONCEPT",
  profile: "PROFILE",
  phenomenon: "PHENOMENON",
  method: "METHOD",
  news: "NEWS",
};

const SLUG_BY_DB: Record<ArticleTypeDb, ArticleTypeSlug> = {
  CONCEPT: "concept",
  PROFILE: "profile",
  PHENOMENON: "phenomenon",
  METHOD: "method",
  NEWS: "news",
};

/** Mặc định của bài chưa được biên tập phân loại (cột có DEFAULT này). */
export const DEFAULT_ARTICLE_TYPE: ArticleTypeSlug = "concept";

/** Đọc tham số URL: giá trị lạ = không lọc, không phải lỗi 404. */
export function parseArticleType(
  value: string | null | undefined,
): ArticleTypeSlug | undefined {
  return (ARTICLE_TYPES as readonly string[]).includes(value ?? "")
    ? (value as ArticleTypeSlug)
    : undefined;
}

export function articleTypeToDb(type: ArticleTypeSlug): ArticleTypeDb {
  return DB_BY_SLUG[type];
}

export function articleTypeFromDb(
  value: string | null | undefined,
): ArticleTypeSlug {
  return SLUG_BY_DB[value as ArticleTypeDb] ?? DEFAULT_ARTICLE_TYPE;
}

/**
 * Khoảng thời gian đọc để lọc. Ba khoảng theo phân bố thật của kho
 * (bài thường 5–9 phút): ngắn ≤5, vừa 6–10, dài >10. `readingTime`
 * là số phút nguyên nên biên không có vùng xám.
 */
export const READING_BUCKETS = ["short", "medium", "long"] as const;
export type ReadingBucket = (typeof READING_BUCKETS)[number];

export function parseReadingBucket(
  value: string | null | undefined,
): ReadingBucket | undefined {
  return (READING_BUCKETS as readonly string[]).includes(value ?? "")
    ? (value as ReadingBucket)
    : undefined;
}

/** Biên [min, max] phút của một khoảng; `max: null` = không chặn trên. */
export function readingBucketRange(bucket: ReadingBucket): {
  min: number;
  max: number | null;
} {
  switch (bucket) {
    case "short":
      return { min: 1, max: 5 };
    case "medium":
      return { min: 6, max: 10 };
    case "long":
      return { min: 11, max: null };
  }
}

/** Một bài có thuộc khoảng đọc này không — dùng chung cho test và UI. */
export function inReadingBucket(
  readingTime: number,
  bucket: ReadingBucket,
): boolean {
  const { min, max } = readingBucketRange(bucket);
  return readingTime >= min && (max === null || readingTime <= max);
}
