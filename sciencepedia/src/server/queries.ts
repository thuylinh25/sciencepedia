import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { TOOL_VIEW_IDS } from "@/lib/site-tools";
import { prisma } from "@/lib/prisma";
import { pickCategoryStarters } from "@/lib/category-starters";
import {
  pickRelated,
  type ArticleMatchSpec,
  type RelatedCandidate,
} from "@/lib/related-articles";
import {
  articleTypeToDb,
  readingBucketRange,
  type ArticleTypeSlug,
  type ReadingBucket,
} from "@/lib/article-type";
import { withoutCategoryDuplicateTags } from "@/lib/taxonomy-cleanup";
import { FIELD_COVERS } from "@/lib/field-covers";

/** Trường tối thiểu để dựng thẻ bài viết — tránh kéo cả `content`. */
export const articleCardSelect = {
  id: true,
  slug: true,
  title: true,
  titleEn: true,
  summary: true,
  summaryEn: true,
  coverImage: true,
  readingTime: true,
  articleType: true,
  views: true,
  featured: true,
  publishedAt: true,
  category: {
    select: { slug: true, name: true, nameEn: true, color: true, icon: true },
  },
  tags: {
    select: { tag: { select: { slug: true, name: true, nameEn: true } } },
  },
  author: { select: { name: true, image: true } },
} satisfies Prisma.ArticleSelect;

export type ArticleCard = Prisma.ArticleGetPayload<{
  select: typeof articleCardSelect;
}>;

const PUBLISHED = { status: "PUBLISHED" as const };

// ---------------------------------------------------------------- Bài viết

export const getFeaturedArticles = unstable_cache(
  async (take = 3) =>
    prisma.article.findMany({
      where: { ...PUBLISHED, featured: true },
      select: articleCardSelect,
      orderBy: { publishedAt: "desc" },
      take,
    }),
  ["featured-articles"],
  { revalidate: 3600, tags: ["articles"] },
);

/**
 * ⚠ CẢNH BÁO: cột `views` hiện bằng 0 trên TOÀN BỘ bài viết (đo ngày
 * 2026-09-02: 35/35 bài PUBLISHED có views = 0).
 *
 * Đường ghi lượt đọc có tồn tại và đúng về mặt mã nguồn — `ViewCounter`
 * (client) → `POST /api/articles/[id]/view` → `incrementViews` — nhưng chưa có
 * lưu lượng người thật nào chạy qua nó, và `prisma/seed.ts` cố ý KHÔNG gán
 * views giả. Vì vậy `orderBy: { views: "desc" }` ở đây thực chất trả về một
 * thứ tự tuỳ ý do Postgres quyết (mọi hàng đồng hạng, không có tie-break).
 *
 * Vì mọi hàng đang đồng hạng, `orderBy` ĐƠN trên `views` trả về thứ tự vật lý
 * trong heap Postgres — đổi sau mỗi UPDATE, tức danh sách nhảy loạn mà không ai
 * sửa gì. Tie-break `publishedAt` làm thứ tự ổn định và, khi đồng hạng, suy
 * biến về đúng thứ tự của "Mới nhất" — một mặc định có nghĩa.
 */
export const getPopularArticles = unstable_cache(
  async (take = 5) =>
    prisma.article.findMany({
      where: PUBLISHED,
      select: articleCardSelect,
      orderBy: [{ views: "desc" }, { publishedAt: "desc" }],
      take,
    }),
  ["popular-articles"],
  { revalidate: 3600, tags: ["articles"] },
);

/**
 * Bài được sửa gần đây nhất — sắp theo `updatedAt`.
 *
 * ⚠ Khác thứ tự mới nhất theo `publishedAt` về mặt ngữ nghĩa, nhưng
 * trên DỮ LIỆU HIỆN TẠI thì gần như vô nghĩa: 34/35 bài PUBLISHED dùng chung
 * đúng một mốc `updatedAt` (2026-09-02T11:59:35.264Z) vì `prisma/seed.ts`
 * upsert lại mọi bài trong một lần chạy, và `@updatedAt` bị đẩy lên đồng loạt.
 * Chỉ `mat-troi` có mốc riêng. Nói cách khác cột này đang ghi lại "lần cuối
 * seed chạm vào hàng", không phải "lần cuối biên tập viên sửa bài".
 *
 * Vì thế phải có tie-break tường minh: nếu chỉ `orderBy: { updatedAt: "desc" }`
 * thì 34 hàng đồng hạng và Postgres trả về theo thứ tự vật lý của heap — đổi
 * sau mỗi lần VACUUM hoặc UPDATE, tức danh sách nhảy loạn mà không ai sửa gì.
 * Thêm `publishedAt` rồi `id` làm cho kết quả ổn định và, khi đồng hạng, suy
 * biến về đúng thứ tự của "Mới nhất".
 */
export const getRecentlyUpdatedArticles = unstable_cache(
  async (take = 6) =>
    prisma.article.findMany({
      where: PUBLISHED,
      select: articleCardSelect,
      orderBy: [{ updatedAt: "desc" }, { publishedAt: "desc" }, { id: "desc" }],
      take,
    }),
  ["recently-updated-articles"],
  { revalidate: 3600, tags: ["articles"] },
);

/**
 * Bài "Bắt đầu từ đây" của một lĩnh vực (audit P2-1): featured trong
 * lĩnh vực (kể cả danh mục con, cùng điều kiện lọc với `listArticles`)
 * trước, lấp bằng bài được đọc nhiều nhất. Logic chọn ở
 * `lib/category-starters.ts` — ở đây chỉ là hai truy vấn.
 *
 * `popular` lấy dư (8) vì một phần có thể trùng featured và bị loại
 * khi gộp; tie-break `publishedAt` cùng lý do với `getPopularArticles`.
 */
// Đệm tầng query (2026-12-23, Hyperdrive chạm 92% trần ngày): trang danh
// mục render lại theo từng colo/isolate, hai truy vấn này lặp nguyên vẹn.
// Thẻ bài đã có mẫu đệm như getPopularArticles (formatDate nhận string).
export const getCategoryStarters = unstable_cache(
  (categorySlug: string, take = 4) => categoryStartersUncached(categorySlug, take),
  ["category-starters"],
  { revalidate: 3600, tags: ["articles", "categories"] },
);

async function categoryStartersUncached(categorySlug: string, take = 4) {
  const inCategory = {
    category: {
      OR: [{ slug: categorySlug }, { parent: { slug: categorySlug } }],
    },
  };

  const [featured, popular] = await Promise.all([
    prisma.article.findMany({
      where: { ...PUBLISHED, featured: true, ...inCategory },
      select: articleCardSelect,
      orderBy: { publishedAt: "desc" },
      take,
    }),
    prisma.article.findMany({
      where: { ...PUBLISHED, ...inCategory },
      select: articleCardSelect,
      orderBy: [{ views: "desc" }, { publishedAt: "desc" }],
      take: take * 2,
    }),
  ]);

  return pickCategoryStarters(featured, popular, take);
}

export type ListArticlesParams = {
  page?: number;
  perPage?: number;
  categorySlug?: string;
  tagSlug?: string;
  /** Lọc loại bài (P2-2) — slug URL, xem `src/lib/article-type.ts`. */
  articleType?: ArticleTypeSlug;
  /** Lọc khoảng thời gian đọc (P2-2). */
  reading?: ReadingBucket;
  sort?: "newest" | "popular" | "alphabetical";
};

async function listArticlesUncached({
  page = 1,
  perPage = 12,
  categorySlug,
  tagSlug,
  articleType,
  reading,
  sort = "newest",
}: ListArticlesParams = {}) {
  const readingRange = reading ? readingBucketRange(reading) : null;
  const where: Prisma.ArticleWhereInput = {
    ...PUBLISHED,
    ...(categorySlug
      ? {
          category: {
            OR: [
              { slug: categorySlug },
              { parent: { slug: categorySlug } },
            ],
          },
        }
      : {}),
    ...(tagSlug ? { tags: { some: { tag: { slug: tagSlug } } } } : {}),
    ...(articleType ? { articleType: articleTypeToDb(articleType) } : {}),
    ...(readingRange
      ? {
          readingTime: {
            gte: readingRange.min,
            ...(readingRange.max !== null ? { lte: readingRange.max } : {}),
          },
        }
      : {}),
  };

  const orderBy: Prisma.ArticleOrderByWithRelationInput =
    sort === "popular"
      ? { views: "desc" }
      : sort === "alphabetical"
        ? { title: "asc" }
        : { publishedAt: "desc" };

  const findPage = (target: number) =>
    prisma.article.findMany({
      where,
      select: articleCardSelect,
      orderBy,
      skip: (target - 1) * perPage,
      take: perPage,
    });

  const requested = Math.max(1, Math.trunc(page) || 1);
  const [optimistic, total] = await Promise.all([
    findPage(requested),
    prisma.article.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / perPage));

  // Trang vượt quá số trang thật (link cũ, URL gõ tay, bài bị gỡ sau khi trang
  // được cache) phải rơi về trang cuối thay vì trả lưới rỗng — và `page` trả ra
  // là trang thật sự đang hiển thị, để thanh phân trang không trỏ đi đâu khác.
  const current = Math.min(requested, totalPages);
  const items = current === requested ? optimistic : await findPage(current);

  return { items, total, page: current, perPage, totalPages };
}

/**
 * Bài đã xuất bản VÀ đã có người ký duyệt — nguồn cho kênh mạng xã hội.
 *
 * Vì sao không dùng `listArticles`: bài đăng thẳng qua form /admin là PUBLISHED
 * nhưng factCheck còn PENDING; mạng xã hội chỉ được nhân bản nội dung đã qua
 * gate accuracy. Sắp theo `reviewedAt` vì bài thường được ký SAU khi đã lên
 * trang (đính chính giữ PUBLISHED), nên lúc ký mới là lúc "có bài mới để đăng".
 * Không trả danh tính người duyệt — kênh ngoài không cần, và byline ở web là
 * "Ban biên tập".
 */
/**
 * Bản cache của `listArticles`: trang /articles đọc searchParams nên SSR mỗi
 * lượt, nhưng dữ liệu danh sách chỉ đổi khi bài đổi — tag `articles` đã được
 * `revalidateArticles` làm mới mỗi lần xuất bản/sửa bài. Bỏ 2 truy vấn
 * Postgres khỏi đường nóng, giảm CPU Worker mỗi lượt mở danh sách.
 */
export const listArticles = unstable_cache(
  (params: ListArticlesParams = {}) => listArticlesUncached(params),
  ["list-articles"],
  { revalidate: 3600, tags: ["articles"] },
);

// Feed verified bị bot/kênh ngoài quét lặp: đệm tầng query như
// listArticles, tag articles gỡ khi đăng/sửa bài.
export const listVerifiedArticles = unstable_cache(
  async (limit = 20, offset = 0) =>
    prisma.article.findMany({
    where: {
      ...PUBLISHED,
      factCheck: "PASSED",
      reviewedById: { not: null },
      reviewedAt: { not: null },
    },
    select: {
      slug: true,
      title: true,
      titleEn: true,
      summary: true,
      summaryEn: true,
      coverImage: true,
      coverImageAlt: true,
      publishedAt: true,
      reviewedAt: true,
      category: {
        select: {
          slug: true,
          name: true,
          nameEn: true,
          parent: { select: { slug: true } },
        },
      },
      tags: { select: { tag: { select: { name: true } } } },
    },
    // Bài ký hàng loạt có cùng reviewedAt: slug làm khoá phụ để thứ tự ổn
    // định giữa các trang, không thì offset có thể lặp hoặc bỏ sót bài.
    orderBy: [{ reviewedAt: "desc" }, { slug: "asc" }],
      take: Math.min(50, Math.max(1, limit)),
      skip: Math.max(0, offset),
    }),
  ["verified-articles"],
  { revalidate: 3600, tags: ["articles"] },
);

/** `cache` của React gộp các lần gọi trùng trong cùng một request. */
export const getArticleBySlug = cache(async (slug: string) =>
  prisma.article.findFirst({
    where: { slug, ...PUBLISHED },
    include: {
      category: {
        select: {
          slug: true,
          name: true,
          nameEn: true,
          color: true,
          icon: true,
          parent: { select: { slug: true, name: true, nameEn: true } },
        },
      },
      tags: { include: { tag: true } },
      // Byline biên tập viên khoa học — hiển thị ai đã duyệt bài này
      reviewedBy: { select: { id: true, name: true, image: true, bio: true } },
      // Khái niệm mà bài trình bày, dùng cho related concepts và prerequisite
      entity: {
        select: {
          id: true,
          slug: true,
          entityType: true,
          canonicalName: true,
          canonicalNameEn: true,
          wikidataQid: true,
        },
      },
      author: { select: { id: true, name: true, image: true, bio: true } },
      // Thiên thể của bài, cho khối "Xem trên bản đồ bầu trời". Chỉ vài chục
      // byte và chỉ bài thiên văn mới có, nên lấy luôn ở đây rẻ hơn một lượt
      // truy vấn thứ hai.
      skyObject: true,
      // Nguồn mạnh nhất lên trước; nguồn đã bị rút vẫn lấy về để cảnh báo
      sources: { orderBy: [{ tier: "asc" }, { year: "desc" }] },
      _count: { select: { comments: true } },
    },
  }),
);

/** Slug cũ -> bài hiện tại, để trả 301 thay vì 404 sau khi đổi slug. */
export const getArticleSlugRedirect = cache(async (oldSlug: string) =>
  prisma.articleSlugRedirect.findUnique({
    where: { oldSlug },
    select: { article: { select: { slug: true, status: true } } },
  }),
);

/**
 * Bài liên quan: ưu tiên trùng thẻ, bù thêm bằng bài cùng danh mục.
 *
 * Sắp theo `publishedAt` chứ không theo `views`: danh sách này nằm trong HTML
 * ISR của trang bài, và sắp theo lượt đọc thì thứ tự (thậm chí bài nào lọt
 * vào) đổi theo lượt đọc — tái dựng ra byte khác, tức một ISR Write. `id` là
 * tie-break để hàng đồng hạng không trả theo thứ tự vật lý của heap.
 */
// Đệm tầng query như getCategoryStarters: bài liên quan lặp theo từng
// lượt render trang bài (bot quét sitemap nhân theo colo), kết quả chỉ
// đổi khi đăng/sửa bài — tag "articles" gỡ đệm đúng lúc đó.
export const getRelatedArticles = unstable_cache(
  (articleId: string, categoryId: string, tagIds: string[], take = 3) =>
    relatedArticlesUncached(articleId, categoryId, tagIds, take),
  ["related-articles"],
  { revalidate: 3600, tags: ["articles"] },
);

async function relatedArticlesUncached(
  articleId: string,
  categoryId: string,
  tagIds: string[],
  take = 3,
) {
  const byTag = tagIds.length
    ? await prisma.article.findMany({
        where: {
          ...PUBLISHED,
          id: { not: articleId },
          tags: { some: { tagId: { in: tagIds } } },
        },
        select: articleCardSelect,
        orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
        take,
      })
    : [];

  if (byTag.length >= take) return byTag;

  const byCategory = await prisma.article.findMany({
    where: {
      ...PUBLISHED,
      categoryId,
      id: { not: articleId, notIn: byTag.map((a) => a.id) },
    },
    select: articleCardSelect,
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take: take - byTag.length,
  });

  return [...byTag, ...byCategory];
}

/**
 * Tăng lượt đọc thêm một.
 *
 * Được gọi từ `/api/articles/[id]/view`, tức từ trình duyệt của người đọc, chứ
 * không phải từ server component của trang bài viết. Lý do: trang đặt
 * `revalidate = 300` và được prerender, nên phần lớn lượt truy cập đến từ bản
 * cache và server component không chạy lại — đếm ở đó thì bỏ sót gần hết. Đã
 * đo: sáu lượt truy cập liên tiếp mà con số không nhúc nhích.
 *
 * Raw SQL chứ không `prisma.article.update`: `@updatedAt` của Prisma đóng dấu
 * lại `updatedAt` ở MỌI lần update qua client, kể cả `views + 1`. Khi còn dùng
 * update, mỗi lượt đọc biến bài thành "vừa sửa" — `dateModified` trong JSON-LD,
 * `article:modified_time`, `<lastmod>` của sitemap và thứ tự "Mới cập nhật"
 * đều đổi theo lượt đọc (đo 2026-10-01: 64/95 bài "sửa" trong 48 giờ, không ai
 * sửa bài nào), và trang bài ISR ra byte khác ở mọi lần tái dựng.
 *
 * Trả về số lượt mới — `ViewCount` hiển thị nó ngay, không cần truy vấn thứ
 * hai. `null` khi không ghi được (bài không tồn tại, lỗi CSDL): một lượt đọc
 * không đáng để làm hỏng gì, nên lỗi được nuốt.
 */
export async function incrementViews(id: string): Promise<number | null> {
  // Chốt phòng xa: nếu sau này lại có chỗ nào gọi hàm này trong lúc prerender,
  // mỗi lần deploy sẽ cộng khống một lượt cho từng bài được dựng sẵn.
  if (process.env.NEXT_PHASE === "phase-production-build") return null;

  try {
    const rows = await prisma.$queryRaw<{ views: number }[]>`
      UPDATE "Article" SET "views" = "views" + 1
      WHERE "id" = ${id}
      RETURNING "views"`;
    return rows[0]?.views ?? null;
  } catch (error) {
    console.error("[views] không tăng được lượt xem:", error);
    return null;
  }
}

/**
 * Cộng một lượt xem cho một mô hình/công cụ và trả về số lượt SAU khi cộng —
 * bản song song của `incrementViews` cho các trang công cụ.
 *
 * Mô hình không có hàng trong CSDL để UPDATE như bài viết, nên đây là
 * INSERT … ON CONFLICT trên khoá chính `toolId` của `ToolViewStat`: lượt xem
 * đầu tiên tạo hàng, các lượt sau cộng dồn, và hai request đồng thời không
 * tạo được hai hàng (cùng lý do `recordView` không dùng `prisma.upsert`).
 * `@updatedAt` không chạy trong SQL thô nên `updatedAt` ghi tay bằng NOW().
 *
 * Hàm này KHÔNG tự kiểm id — route gọi nó phải đã đối chiếu `isToolViewId`,
 * vì endpoint là công khai và id lạ không được phép tạo hàng.
 */
export async function incrementToolViews(toolId: string): Promise<number | null> {
  // Như incrementViews: đừng để một lần prerender nào cộng khống lượt xem.
  if (process.env.NEXT_PHASE === "phase-production-build") return null;

  try {
    const rows = await prisma.$queryRaw<{ views: number }[]>`
      INSERT INTO "ToolViewStat" ("toolId", "views", "updatedAt")
      VALUES (${toolId}, 1, NOW())
      ON CONFLICT ("toolId") DO UPDATE SET
        "views" = "ToolViewStat"."views" + 1,
        "updatedAt" = NOW()
      RETURNING "views"`;
    return rows[0]?.views ?? null;
  } catch (error) {
    console.error("[tool-views] không tăng được lượt xem:", error);
    return null;
  }
}

/**
 * Bài đã xuất bản theo danh sách slug cho trước — nguồn của trang Series
 * (`src/lib/series.ts` giữ thứ tự đọc; hàm này chỉ lấy dữ liệu thẻ bài).
 * Slug không còn bài PUBLISHED tương ứng đơn giản là vắng mặt trong kết
 * quả: trang series lọc theo thứ tự định nghĩa nên bài bị gỡ tự rơi khỏi
 * lộ trình thay vì thành link chết.
 */
const getArticlesBySlugsCached = unstable_cache(
  async (slugs: string[]) =>
    prisma.article.findMany({
      where: { ...PUBLISHED, slug: { in: slugs } },
      select: articleCardSelect,
    }),
  ["articles-by-slugs"],
  { revalidate: 3600, tags: ["articles"] },
);

export const getArticlesBySlugs = cache(async (slugs: readonly string[]) =>
  getArticlesBySlugsCached([...new Set(slugs)].sort()),
);

/**
 * Danh sách slug đã xuất bản — dùng cho `generateStaticParams` và sitemap.
 *
 * KHÔNG bọc `unstable_cache` ở đây. Next lưu kết quả của nó xuống `.next/cache`
 * và khôi phục thư mục đó giữa các lần build (Vercel cũng vậy), nên một bản
 * build có thể đọc lại danh sách cũ và lặng lẽ bỏ sót những bài mới đăng.
 * Đúng chuyện đã xảy ra: bài mới có mặt trong sitemap nhưng không được
 * prerender, phải chờ render theo yêu cầu ở lần truy cập đầu tiên.
 *
 * Hàm này chỉ chạy lúc build và lúc revalidate, mỗi lần một truy vấn — không
 * đáng để đánh đổi lấy nguy cơ build ra thiếu trang.
 */
export const getPublishedSlugs = cache(async () =>
  prisma.article.findMany({
    where: PUBLISHED,
    select: { slug: true, updatedAt: true, publishedAt: true },
    orderBy: { publishedAt: "desc" },
  }),
);

/**
 * Slug của các bài đã xuất bản CHƯA có bản tiếng Anh. Trang `/en` của chúng
 * hiện nội dung tiếng Việt, nên sitemap không liệt kê URL `/en` đó và hreflang
 * chỉ khai `vi` — xem `availableLocales` trong `buildMetadata`.
 * Cùng điều kiện với `isFallback()`; truy vấn riêng để sitemap khỏi kéo cả
 * thân bài tiếng Anh về chỉ để kiểm tra nó có rỗng không.
 */
export const getUntranslatedSlugs = cache(async () => {
  const rows = await prisma.$queryRaw<{ slug: string }[]>`
    SELECT slug FROM "Article"
    WHERE status = 'PUBLISHED' AND COALESCE(TRIM("contentEn"), '') = ''`;
  return new Set(rows.map((row) => row.slug));
});

// ---------------------------------------------------------------- Danh mục

/**
 * Số bài PUBLISHED của từng danh mục, đã cộng dồn cả nhánh con.
 *
 * `_count.articles` của Prisma chỉ đếm bài gán trực tiếp và không lọc trạng
 * thái. Bài viết luôn nằm ở danh mục lá (ví dụ "Hệ Mặt Trời"), nên danh mục gốc
 * như "Vũ trụ" hiển thị 0 bài dù `listArticles` vẫn trả về bài của cả nhánh.
 */
const publishedCountByCategory = cache(async () => {
  const [groups, tree] = await Promise.all([
    prisma.article.groupBy({
      by: ["categoryId"],
      where: PUBLISHED,
      _count: { _all: true },
    }),
    prisma.category.findMany({ select: { id: true, parentId: true } }),
  ]);

  const parentOf = new Map(tree.map(({ id, parentId }) => [id, parentId]));
  const totals = new Map<string, number>(tree.map(({ id }) => [id, 0]));

  for (const group of groups) {
    // Cộng cho chính danh mục và mọi tổ tiên của nó. `seen` chặn vòng lặp vô
    // hạn nếu cây danh mục bị hỏng (hai danh mục trỏ vòng về nhau).
    const seen = new Set<string>();
    let cursor: string | null | undefined = group.categoryId;

    while (cursor && !seen.has(cursor)) {
      seen.add(cursor);
      totals.set(cursor, (totals.get(cursor) ?? 0) + group._count._all);
      cursor = parentOf.get(cursor);
    }
  }

  return totals;
});

/** Thay `_count.articles` bằng con số đã cộng dồn ở trên. */
function withRolledUpCount<
  T extends { id: string; _count: { articles: number } },
>(category: T, totals: Map<string, number>): T {
  return {
    ...category,
    _count: { ...category._count, articles: totals.get(category.id) ?? 0 },
  };
}

/**
 * Ảnh đại diện cho mỗi lĩnh vực gốc, khoá theo slug.
 *
 * **Ưu tiên `Category.coverImage`,** chỉ mượn ảnh bìa của bài **mới nhất**
 * trong lĩnh vực khi trường đó còn rỗng.
 *
 * **Vì sao ưu tiên trường của danh mục.** Ảnh của một lĩnh vực phải đại diện
 * cho cả lĩnh vực và phải ổn định — người đọc nhận ra "Vũ trụ" qua ảnh của nó.
 * Ảnh mượn từ bài mới nhất không có cả hai tính chất đó: nó nói về một bài chứ
 * không về lĩnh vực, và nó đổi mỗi lần xuất bản bài mới. Cả 5 lĩnh vực gốc nay
 * đã được gán ảnh có kiểm giấy phép, nên đường mượn chỉ còn là lưới an toàn
 * cho lĩnh vực mới lập mà biên tập chưa kịp chọn ảnh.
 *
 * **Vì sao vẫn giữ đường mượn.** Bỏ hẳn thì một lĩnh vực mới sẽ ra card trơn
 * cho tới khi có người gán ảnh thủ công. Giữ lại thì trạng thái xấu nhất là
 * ảnh không thật khớp — rẻ hơn nhiều so với card trống.
 *
 * Một truy vấn cho cả cây thay vì một truy vấn mỗi lĩnh vực: kho chỉ vài chục
 * bài, lọc trong bộ nhớ rẻ hơn năm vòng đi lại cơ sở dữ liệu.
 */
export const getCategoryCovers = unstable_cache(
  async (): Promise<Record<string, string>> => {
    const [roots, articles] = await Promise.all([
      prisma.category.findMany({
        where: { parentId: null },
        select: {
          slug: true,
          id: true,
          coverImage: true,
          children: { select: { id: true } },
        },
      }),
      prisma.article.findMany({
        where: { ...PUBLISHED, coverImage: { not: null } },
        select: { categoryId: true, coverImage: true },
        orderBy: { publishedAt: "desc" },
      }),
    ]);

    const covers: Record<string, string> = {};
    for (const root of roots) {
      // Bộ minh họa cố định Linh chốt 22/12/2026 thắng ảnh trong cơ sở
      // dữ liệu — xem `field-covers.ts`.
      if (FIELD_COVERS[root.slug]) {
        covers[root.slug] = FIELD_COVERS[root.slug];
        continue;
      }
      if (root.coverImage) {
        covers[root.slug] = root.coverImage;
        continue;
      }
      const ids = new Set([root.id, ...root.children.map((c) => c.id)]);
      const newest = articles.find((a) => ids.has(a.categoryId));
      if (newest?.coverImage) covers[root.slug] = newest.coverImage;
    }
    return covers;
  },
  ["category-covers-v3"],
  { revalidate: 3600, tags: ["categories", "articles"] },
);

export const getRootCategories = unstable_cache(
  async () => {
    const [categories, totals] = await Promise.all([
      prisma.category.findMany({
        where: { parentId: null },
        orderBy: [{ order: "asc" }, { slug: "asc" }],
        include: {
          children: {
            orderBy: [{ order: "asc" }, { slug: "asc" }],
            include: { _count: { select: { articles: true } } },
          },
          _count: { select: { articles: true } },
        },
      }),
      publishedCountByCategory(),
    ]);

    return categories.map((category) => ({
      ...withRolledUpCount(category, totals),
      children: category.children.map((child) =>
        withRolledUpCount(child, totals),
      ),
    }));
  },
  ["root-categories"],
  { revalidate: 3600, tags: ["categories", "articles"] },
);

/**
 * Lĩnh vực gốc cho thanh điều hướng và footer — CHỈ bốn trường giao diện dùng.
 *
 * Tách khỏi `getRootCategories` vì layout chung bọc MỌI trang: dữ liệu cache của
 * layout quyết định nhịp tái dựng của cả site. `getRootCategories` mang số bài
 * (tag `articles`, 600 s) — dùng nó ở layout là (1) mọi trang, kể cả trang tĩnh
 * như /contact, bị kéo về ISR 10 phút, và (2) mỗi lần lưu một bài là cả site
 * stale. Menu không in số bài, nên không có lý do gì để phụ thuộc bài viết.
 *
 * Chỉ tag `categories`: tạo/sửa/xoá danh mục trong admin đã gọi
 * `revalidateTag("categories")` (`server/actions/taxonomy.ts`). TTL một ngày là
 * lưới hứng cho sửa danh mục ngoài admin (script, SQL tay).
 */
export const getNavigationCategories = unstable_cache(
  async () =>
    prisma.category.findMany({
      where: { parentId: null },
      orderBy: [{ order: "asc" }, { slug: "asc" }],
      select: { slug: true, name: true, nameEn: true, icon: true },
    }),
  ["navigation-categories"],
  { revalidate: 86400, tags: ["categories"] },
);

export const getAllCategories = unstable_cache(
  async () => {
    const [categories, totals] = await Promise.all([
      prisma.category.findMany({
        orderBy: [{ order: "asc" }, { name: "asc" }],
        include: { _count: { select: { articles: true } } },
      }),
      publishedCountByCategory(),
    ]);

    return categories.map((category) => withRolledUpCount(category, totals));
  },
  ["all-categories"],
  { revalidate: 3600, tags: ["categories", "articles"] },
);

export const getCategoryBySlug = unstable_cache(
  async (slug: string) => {
  const category = await prisma.category.findUnique({
    where: { slug },
    include: {
      parent: { select: { slug: true, name: true, nameEn: true } },
      children: {
        orderBy: [{ order: "asc" }, { slug: "asc" }],
        include: { _count: { select: { articles: true } } },
      },
      _count: { select: { articles: true } },
    },
  });
  if (!category) return null;

  const totals = await publishedCountByCategory();

    return {
      ...withRolledUpCount(category, totals),
      children: category.children.map((child) =>
        withRolledUpCount(child, totals),
      ),
    };
  },
  ["category-by-slug"],
  { revalidate: 3600, tags: ["categories", "articles"] },
);

// ---------------------------------------------------------------- Thẻ

export const getAllTags = unstable_cache(
  async () => {
    const [tags, categories] = await Promise.all([
      prisma.tag.findMany({
        orderBy: { name: "asc" },
        include: { _count: { select: { articles: true } } },
      }),
      prisma.category.findMany({ select: { slug: true } }),
    ]);
    // Thẻ trùng slug danh mục (P2-2) không hiện ở bất kỳ danh sách thẻ
    // nào, kể cả trước khi script dọn DB được chạy.
    return withoutCategoryDuplicateTags(
      tags,
      categories.map((category) => category.slug),
    );
  },
  ["all-tags"],
  { revalidate: 3600, tags: ["tags"] },
);

export const getTagBySlug = unstable_cache(
  async (slug: string) =>
    prisma.tag.findUnique({
      where: { slug },
      include: { _count: { select: { articles: true } } },
    }),
  ["tag-by-slug"],
  { revalidate: 3600, tags: ["tags", "articles"] },
);

/**
 * Thẻ dùng cho dải chip điều hướng.
 *
 * `_count.articles` ở đây được LỌC theo `status: PUBLISHED`. `getAllTags`
 * không lọc, nên nó đếm cả bài DRAFT/REVIEW: một thẻ chỉ gắn với bài nháp vẫn
 * hiện "3 bài" rồi dẫn tới trang trống, vì `listArticles` chỉ trả bài đã đăng.
 */
const tagChipSelect = {
  id: true,
  slug: true,
  name: true,
  nameEn: true,
  color: true,
  _count: { select: { articles: { where: { article: PUBLISHED } } } },
} satisfies Prisma.TagSelect;

export type TagChip = Prisma.TagGetPayload<{ select: typeof tagChipSelect }>;

/**
 * Thẻ có ít nhất một bài ĐÃ ĐĂNG, xếp theo số bài giảm dần.
 *
 * Chặn thẻ rỗng ở tầng query chứ không ở UI: hiện `khi-hau` và `luong-tu` có 0
 * bài, chip trỏ vào chúng là chip dẫn tới trang trống. Lọc ở UI thì mỗi nơi
 * hiển thị thẻ lại phải nhớ lọc lại một lần — sớm muộn cũng có chỗ quên.
 *
 * Sắp xếp làm ở JS chứ không phải `orderBy: { articles: { _count: "desc" } }`:
 * order-by-count của Prisma đếm TOÀN BỘ hàng ArticleTag, không nhận điều kiện
 * lọc, nên nó sẽ xếp theo một con số khác với con số đem hiển thị. Với 19 thẻ
 * (và vài trăm thẻ trong tương lai gần) sắp ở JS rẻ hơn nhiều so với sai lệch.
 */
export const getTagsWithArticles = unstable_cache(
  async (take = 12): Promise<TagChip[]> => {
    const [allTags, categories] = await Promise.all([
      prisma.tag.findMany({
        where: { articles: { some: { article: PUBLISHED } } },
        select: tagChipSelect,
      }),
      prisma.category.findMany({ select: { slug: true } }),
    ]);
    const tags = withoutCategoryDuplicateTags(
      allTags,
      categories.map((category) => category.slug),
    );

    return tags
      .sort(
        (a, b) =>
          b._count.articles - a._count.articles ||
          a.name.localeCompare(b.name, "vi"),
      )
      .slice(0, Math.max(0, Math.trunc(take)));
  },
  ["tags-with-articles"],
  { revalidate: 3600, tags: ["tags", "articles"] },
);

// ------------------------------------------------------------- Khám phá

/** Kết quả raw SQL là dữ liệu ngoài biên — parse chứ không ép kiểu. */
const slugRows = z.array(z.object({ slug: z.string().min(1) }));

/**
 * Slug một bài đã đăng, chọn ngẫu nhiên — phục vụ route `/random`.
 *
 * KHÔNG bọc `unstable_cache`. Cache sẽ đóng băng kết quả và "ngẫu nhiên" biến
 * thành "cùng một bài suốt 10 phút". Route gọi hàm này phải là dynamic
 * (`export const dynamic = "force-dynamic"`), nếu không Next sẽ prerender nó
 * lúc build và ghim vĩnh viễn một bài.
 *
 * Vì sao `ORDER BY random()` chứ không phải "đếm rồi skip ngẫu nhiên":
 *
 *   - `random()` là MỘT lượt đi-về tới Postgres. Cách đếm-rồi-skip cần hai
 *     (`COUNT(*)`, rồi `OFFSET n`), và với Supabase qua pooler mỗi lượt tốn
 *     ~15–30 ms mạng — đắt hơn nhiều so với phần CPU mà nó tiết kiệm được.
 *   - Ở 35 bài: seq scan + top-N heapsort, đo được 0,1 ms. Không đáng bàn.
 *   - Ở 10.000 bài: vẫn seq scan toàn bảng nhưng chỉ giữ 1 hàng trong heap —
 *     cỡ 3–6 ms trên bảng vài MB, tức vẫn rẻ hơn một lượt đi-về mạng thừa.
 *     `OFFSET n` cũng phải quét qua n hàng nên không hề nhanh hơn.
 *   - Điểm gãy nằm ở khoảng vài trăm nghìn hàng, khi seq scan bắt đầu tốn I/O
 *     thật. Đến lúc đó mới đổi sang `TABLESAMPLE SYSTEM_ROWS(1)` hoặc bốc theo
 *     một cột số ngẫu nhiên có index. Bây giờ mà làm là tối ưu hoá mù.
 */
export async function getRandomPublishedSlug(): Promise<string | null> {
  const rows = await prisma.$queryRaw`
    SELECT slug
    FROM "Article"
    WHERE status = 'PUBLISHED'
    ORDER BY random()
    LIMIT 1
  `;

  const parsed = slugRows.safeParse(rows);
  if (!parsed.success) {
    console.error("[random] kết quả truy vấn không đúng dạng:", parsed.error);
    return null;
  }

  return parsed.data[0]?.slug ?? null;
}

/**
 * Lọc ra những slug đã xuất bản trong một danh sách cho trước.
 *
 * Dùng cho các khối có link tới bài viết ĐƯỢC VIẾT CỨNG trong code — thư viện
 * ảnh Hệ Mặt Trời là chỗ đầu tiên. Ở đó slug đến từ `solar-data.ts` chứ không
 * từ cơ sở dữ liệu, nên không có gì bảo đảm bài tương ứng đã tồn tại và đã
 * xuất bản: trang bài chỉ nhận `status: PUBLISHED`, và một bài còn ở bản nháp
 * sẽ cho ra 404 ngay giữa một trang đang chạy tốt.
 *
 * `cache` của React chứ không phải `unstable_cache`: dữ liệu này đổi mỗi lần
 * xuất bản một bài, và trang gọi nó đã có `revalidate` riêng rồi.
 */
const filterPublishedSlugsCached = unstable_cache(
  async (slugs: string[]): Promise<string[]> => {
    const rows = await prisma.article.findMany({
      where: { ...PUBLISHED, slug: { in: slugs } },
      select: { slug: true },
    });
    return rows.map((row) => row.slug);
  },
  ["filter-published-slugs"],
  { revalidate: 86400, tags: ["articles"] },
);

export const filterPublishedSlugs = cache(
  async (slugs: string[]): Promise<Set<string>> => {
    if (slugs.length === 0) return new Set();

    /*
     * Nuốt lỗi kết nối và trả về tập rỗng.
     *
     * Hàm này chỉ quyết định có in link "Đọc bài chi tiết" hay không. Mất nó
     * thì thẻ vẫn đủ dùng; mất cả trang thì không. Mà chuyện đó đã xảy ra
     * thật: `/space-map` trước đây không chạm cơ sở dữ liệu, thêm truy vấn
     * này vào là nó thừa hưởng luôn khả năng chết theo, và một lần cơ sở dữ
     * liệu không với tới được đã làm hỏng cả lượt build ở bước prerender.
     *
     * Tập rỗng nghĩa là "coi như chưa bài nào xuất bản": không link nào hiện,
     * và cũng không link nào dẫn vào 404. Sai về phía im lặng, không sai về
     * phía hỏng.
     */
    try {
      return new Set(
        await filterPublishedSlugsCached([...new Set(slugs)].sort()),
      );
    } catch (error) {
      console.error("[filterPublishedSlugs] không truy vấn được:", error);
      return new Set<string>();
    }
  },
);

/**
 * Như `filterPublishedSlugs` nhưng kèm tiêu đề — cho chỗ in hẳn tên bài làm
 * chữ của link (bảng chi tiết ở Bản đồ cơ thể người). Cùng lối nuốt lỗi: mất
 * CSDL thì không link nào hiện, trang vẫn dựng được.
 */
const getPublishedArticleTitlesCached = unstable_cache(
  async (
    slugs: string[],
  ): Promise<{ slug: string; title: string; titleEn: string | null }[]> =>
    prisma.article.findMany({
      where: { ...PUBLISHED, slug: { in: slugs } },
      select: { slug: true, title: true, titleEn: true },
    }),
  ["published-article-titles"],
  { revalidate: 86400, tags: ["articles"] },
);

export const getPublishedArticleTitles = cache(
  async (
    slugs: string[],
  ): Promise<{ slug: string; title: string; titleEn: string | null }[]> => {
    const normalizedSlugs = [...new Set(slugs)].sort();
    if (normalizedSlugs.length === 0) return [];
    try {
      return await getPublishedArticleTitlesCached(normalizedSlugs);
    } catch (error) {
      // Lỗi nằm NGOÀI unstable_cache: một lần DB chớp tắt không đóng băng
      // danh sách rỗng trong data-cache suốt 24 giờ.
      console.error("[getPublishedArticleTitles] không truy vấn được:", error);
      return [];
    }
  },
);

/**
 * Bài "Đọc thêm" cho một trang mô hình Thế giới vi mô (kiểm toán M7):
 * lấy mọi bài ĐÃ XUẤT BẢN thuộc danh mục hoặc mang thẻ mà mô hình khai
 * trong `articleMatch`, rồi để `pickRelated` chấm điểm và cắt tối đa 3.
 * Cùng lối nuốt lỗi với `getPublishedArticleTitles`: mất CSDL thì khối
 * đọc thêm biến mất, trang vẫn dựng được.
 */
type RelatedArticleForModel = {
  slug: string;
  title: string;
  titleEn: string | null;
  categoryName: string;
  categoryNameEn: string;
};

const getRelatedArticlesForModelCached = unstable_cache(
  async (spec: ArticleMatchSpec): Promise<RelatedArticleForModel[]> => {
    const rows = await prisma.article.findMany({
      where: {
        ...PUBLISHED,
        OR: [
          ...(spec.categories.length > 0
            ? [{ category: { slug: { in: spec.categories } } }]
            : []),
          ...(spec.tags.length > 0
            ? [{ tags: { some: { tag: { slug: { in: spec.tags } } } } }]
            : []),
        ],
      },
      select: {
        slug: true,
        title: true,
        titleEn: true,
        views: true,
        category: { select: { slug: true, name: true, nameEn: true } },
        tags: { select: { tag: { select: { slug: true } } } },
      },
    });
    const bySlug = new Map(rows.map((r) => [r.slug, r]));
    const candidates: RelatedCandidate[] = rows.map((r) => ({
      slug: r.slug,
      views: r.views,
      categorySlug: r.category.slug,
      tagSlugs: r.tags.map((t) => t.tag.slug),
    }));
    return pickRelated(candidates, spec).map((c) => {
      const r = bySlug.get(c.slug);
      return {
        slug: c.slug,
        title: r?.title ?? c.slug,
        titleEn: r?.titleEn ?? null,
        categoryName: r?.category.name ?? "",
        categoryNameEn: r?.category.nameEn ?? "",
      };
    });
  },
  ["related-articles-for-model"],
  { revalidate: 86400, tags: ["articles"] },
);

export const getRelatedArticlesForModel = cache(
  async (spec: ArticleMatchSpec): Promise<RelatedArticleForModel[]> => {
    const normalizedSpec: ArticleMatchSpec = {
      categories: [...new Set(spec.categories)].sort(),
      tags: [...new Set(spec.tags)].sort(),
    };
    if (
      normalizedSpec.categories.length === 0 &&
      normalizedSpec.tags.length === 0
    ) {
      return [];
    }
    try {
      return await getRelatedArticlesForModelCached(normalizedSpec);
    } catch (error) {
      // Như trên: lỗi DB không được vào data-cache; chỉ kết quả thật mới
      // được đệm 24 giờ và tag `articles` làm mới khi bài viết thay đổi.
      console.error("[getRelatedArticlesForModel] không truy vấn được:", error);
      return [];
    }
  },
);

/**
 * Múi giờ dùng để cắt ngày. Vercel chạy UTC, nên nếu không ghim múi giờ thì
 * "bài hôm nay" sẽ đổi lúc 7 giờ sáng giờ Việt Nam.
 */
const DAILY_TIME_ZONE = "Asia/Ho_Chi_Minh";

/** Khoá ngày dạng `YYYY-MM-DD` theo giờ Việt Nam. `en-CA` cho đúng thứ tự đó. */
export function currentDayKey(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DAILY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * FNV-1a 32-bit. Cần một hàm băm ổn định QUA CÁC LẦN DEPLOY và các phiên bản
 * Node — nên không dùng `Math.random`, không dùng `hashCode` tự chế phụ thuộc
 * thứ tự mảng, và không dùng `crypto.randomUUID`.
 */
function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export type DailyPick = {
  dayKey: string;
  article: ArticleCard | null;
  tags: TagChip[];
};

/**
 * Phần thật sự chạm DB. Nhận `dayKey` làm THAM SỐ — đây là mấu chốt, xem chú
 * thích của `getDailyPick`.
 */
const dailyPickFor = unstable_cache(
  async (dayKey: string, tagTake: number): Promise<DailyPick> => {
    // Chọn bằng `md5(id || dayKey)` ngay trong Postgres: deterministic theo
    // ngày, ổn định qua mọi lần deploy, và không phải kéo 35 (hay 10.000) id
    // về Node chỉ để bốc một hàng. Băm theo TỪNG id thay vì "modulo trên vị
    // trí thứ n" có một tính chất quan trọng: đăng thêm bài giữa ngày chỉ đổi
    // lựa chọn với xác suất 1/n, thay vì làm lệch toàn bộ danh sách và đổi
    // bài của hôm nay ngay lập tức.
    const rows = await prisma.$queryRaw`
      SELECT slug
      FROM "Article"
      WHERE status = 'PUBLISHED'
      ORDER BY md5(id || ${dayKey}::text)
      LIMIT 1
    `;

    const parsed = slugRows.safeParse(rows);
    if (!parsed.success) {
      console.error("[daily] kết quả truy vấn không đúng dạng:", parsed.error);
    }

    const slug = parsed.success ? parsed.data[0]?.slug : undefined;

    const [article, allTags] = await Promise.all([
      slug
        ? prisma.article.findFirst({
            where: { slug, ...PUBLISHED },
            select: articleCardSelect,
          })
        : Promise.resolve(null),
      getTagsWithArticles(64),
    ]);

    // Thẻ của ngày: xáo trộn deterministic trên tập thẻ ĐÃ lọc rỗng, nên chip
    // nào cũng dẫn tới một trang có bài. Không truy vấn thêm.
    const tags = allTags
      .map((tag) => ({ tag, rank: fnv1a(`${dayKey}:${tag.id}`) }))
      .sort((a, b) => a.rank - b.rank || a.tag.slug.localeCompare(b.tag.slug))
      .slice(0, Math.max(0, Math.trunc(tagTake)))
      .map((entry) => entry.tag);

    return { dayKey, article, tags };
  },
  ["daily-pick"],
  { revalidate: 3600, tags: ["articles", "tags"] },
);

/**
 * "Bài viết hôm nay" — cùng một ngày cho cùng một kết quả, sang ngày mới thì
 * đổi. Trang chủ là static/ISR nên "ngẫu nhiên mỗi lần tải" là bất khả thi:
 * HTML được dựng sẵn và phục vụ lại cho mọi người.
 *
 * ---- Tương tác với cache: đây là chỗ dễ sai nhất, có HAI lớp ----
 *
 * Lớp 1 — `unstable_cache`. `new Date()` được gọi Ở ĐÂY, ngoài hàm cached, rồi
 * `dayKey` truyền vào như một tham số. Next đưa tham số vào khoá cache, nên
 * sang ngày mới là một khoá mới, tức cache MISS ngay, không phải chờ hết
 * `revalidate`. Nếu gọi `new Date()` BÊN TRONG hàm cached thì ngày bị đông
 * cứng cùng với kết quả và mùng 3 vẫn trả bài của mùng 2 — đúng cái bẫy cần
 * tránh. `revalidate: 3600` bên trong chỉ để dữ liệu bài không quá cũ, nó
 * không còn liên quan gì tới việc đổi ngày.
 *
 * Lớp 2 — ISR của trang chủ, và ĐÂY MỚI LÀ RÀNG BUỘC THẬT. Cache của tầng
 * query có miss đúng lúc nửa đêm cũng vô ích nếu trang chủ không được render
 * lại: người đọc vẫn nhận bản HTML cũ. Trần thời gian trễ = `revalidate` của
 * `src/app/[locale]/page.tsx`, cộng thời gian tới lượt truy cập đầu tiên sau
 * khi hết hạn (Next revalidate theo kiểu stale-while-revalidate: lượt truy cập
 * đầu tiên sau khi hết hạn vẫn nhận bản cũ, lượt sau mới nhận bản mới).
 *
 * Hai cách xử lý, chọn một:
 *
 *   a) Đặt `export const revalidate = 900` ở trang chủ. Bài của ngày mới lên
 *      trong vòng ~15–30 phút sau nửa đêm. Không cần hạ tầng gì thêm. Với 35
 *      bài và lưu lượng hiện tại, đây là lựa chọn đúng.
 *   b) Muốn đổi đúng 00:00: thêm Vercel Cron chạy `0 17 * * *` UTC (= 00:00
 *      giờ Việt Nam) gọi một route gọi `revalidateTag("articles")` hoặc
 *      `revalidatePath("/vi", "page")`. Chính xác tuyệt đối, đổi lại là một
 *      cron và một route được bảo vệ bằng secret.
 *
 * Lưu ý build: trang chủ được prerender lúc build, nên bản HTML đầu tiên mang
 * `dayKey` của NGÀY BUILD. Không sao miễn là trang chủ có `revalidate` hữu
 * hạn — nhưng nếu ai đó đặt `revalidate = false` thì bài "hôm nay" sẽ đứng im
 * ở ngày deploy cho tới lần deploy kế tiếp.
 */
export function getDailyPick(tagTake = 6): Promise<DailyPick> {
  return dailyPickFor(currentDayKey(), tagTake);
}

// ---------------------------------------------------------------- Thống kê

/**
 * Bốn con số trên StatsBand. Mỗi con số phải khớp ĐÚNG với thứ nhãn của nó hứa.
 *
 *  - `categories` đếm DANH MỤC GỐC, không phải toàn bộ cây. Nhãn là "Lĩnh vực
 *    khoa học"; `category.count()` trả 14 vì kể cả danh mục con, trong khi chỉ
 *    có 5 lĩnh vực thật — phóng đại gần 3×.
 *  - `tags` chỉ đếm thẻ CÓ ÍT NHẤT MỘT BÀI ĐÃ ĐĂNG. `tag.count()` trả 19, kể
 *    cả 2 thẻ rỗng; hứa nội dung không tồn tại rồi dẫn tới trang trống.
 *
 * Không làm tròn lên, không "35+". Đây là bách khoa toàn thư khoa học: thổi số
 * của chính mình phá đúng thứ tài sản mà sản phẩm bán.
 */
export const getSiteStats = unstable_cache(
  async () => {
    const [articles, categories, tags, views] = await Promise.all([
      prisma.article.count({ where: PUBLISHED }),
      prisma.category.count({ where: { parentId: null } }),
      prisma.tag.count({
        where: { articles: { some: { article: PUBLISHED } } },
      }),
      prisma.article.aggregate({ where: PUBLISHED, _sum: { views: true } }),
    ]);

    return {
      articles,
      categories,
      tags,
      views: views._sum.views ?? 0,
    };
  },
  ["site-stats"],
  { revalidate: 900, tags: ["articles", "categories", "tags"] },
);

export async function getAdminStats() {
  const [total, published, drafts, users, views, recent, categories, toolStats, categoryViews] =
    await Promise.all([
      prisma.article.count(),
      prisma.article.count({ where: PUBLISHED }),
      prisma.article.count({ where: { status: "DRAFT" } }),
      prisma.user.count(),
      prisma.article.aggregate({ _sum: { views: true } }),
      prisma.article.findMany({
        select: {
          id: true,
          slug: true,
          title: true,
          status: true,
          views: true,
          updatedAt: true,
          category: { select: { name: true, nameEn: true, color: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 8,
      }),
      prisma.category.findMany({
        select: {
          id: true,
          name: true,
          nameEn: true,
          color: true,
        },
        orderBy: [{ order: "asc" }, { slug: "asc" }],
      }),
      prisma.toolViewStat.findMany({
        select: { toolId: true, views: true },
      }),
      prisma.article.groupBy({
        by: ["categoryId"],
        where: PUBLISHED,
        _sum: { views: true },
      }),
    ]);

  // Lượt xem theo lĩnh vực: tổng `views` của bài ĐÃ XUẤT BẢN trong từng lĩnh
  // vực. Trước đây mục này ở admin nạp `_count.articles` — tức SỐ BÀI — dưới
  // tiêu đề "Lượt xem theo lĩnh vực", hai con số trả lời hai câu hỏi khác
  // nhau. Chỉ tính PUBLISHED vì lượt xem là số liệu công khai: bản nháp chưa
  // ai đọc được, cộng vào là lẫn số nội bộ vào số công bố. Danh sách hiển thị
  // vẫn là mọi lĩnh vực theo thứ tự danh mục (lĩnh vực chưa có lượt xem thì
  // 0), như mục theo mô hình ở dưới tra vào registry.
  const viewsByCategoryId = new Map(
    categoryViews.map((row) => [row.categoryId, row._sum.views ?? 0]),
  );
  const byCategory = categories.map((category) => ({
    name: category.name,
    nameEn: category.nameEn,
    color: category.color,
    views: viewsByCategoryId.get(category.id) ?? 0,
  }));

  // Lượt xem theo mô hình: danh sách hiển thị là REGISTRY (mọi công cụ, theo
  // thứ tự registry), số liệu tra vào bảng đếm — công cụ chưa có hàng thì 0.
  // Hàng nào trong bảng không còn thuộc registry (công cụ đã gỡ) thì bỏ qua:
  // bảng tổng quan trình bày các công cụ đang có, không trình bày lịch sử.
  const toolViews = new Map(toolStats.map((row) => [row.toolId, row.views]));
  const byTool = TOOL_VIEW_IDS.map((id) => ({
    id,
    views: toolViews.get(id) ?? 0,
  }));

  return {
    total,
    published,
    drafts,
    users,
    views: views._sum.views ?? 0,
    recent,
    byCategory,
    byTool,
  };
}

// ------------------------------------------------------- Knowledge graph

/**
 * Bài cần đọc trước — đi ngược cạnh PREREQUISITE_OF.
 *
 * Cạnh có hướng `A PREREQUISITE_OF B` nghĩa là "phải hiểu A trước khi hiểu B",
 * nên tiền đề của bài hiện tại là các cạnh ĐI VÀO entity của nó.
 *
 * Chỉ lấy một bậc. Chuỗi tiền đề đầy đủ là việc của learning path, không phải
 * của trang bài viết: đổ cả cây lên trang chỉ làm người đọc bối rối.
 */
export const getPrerequisites = cache(async (entityId: string, take = 4) => {
  const edges = await prisma.relationship.findMany({
    where: { toEntityId: entityId, relType: "PREREQUISITE_OF" },
    orderBy: { weight: "desc" },
    take,
    select: {
      fromEntity: {
        select: {
          slug: true,
          canonicalName: true,
          canonicalNameEn: true,
          articles: {
            where: PUBLISHED,
            select: articleCardSelect,
            take: 1,
          },
        },
      },
    },
  });

  // Tiền đề chưa có bài viết thì bỏ qua: link tới trang trống còn tệ hơn
  // không link. content-curator nhặt các khoảng trống này qua báo cáo riêng.
  return edges
    .map((edge) => edge.fromEntity.articles[0])
    .filter((article): article is ArticleCard => Boolean(article));
});

/**
 * Khái niệm liên quan theo graph — hai chiều, bỏ quan hệ phân cấp.
 *
 * IS_A và PART_OF đã được thể hiện bằng breadcrumb và danh mục rồi, lặp lại ở
 * đây chỉ tốn chỗ. PREREQUISITE_OF có khối riêng. Còn lại là các quan hệ ngang
 * thực sự mở rộng hiểu biết: nguyên nhân, ứng dụng, khái niệm hay bị nhầm lẫn.
 */
const LATERAL_RELATIONS = [
  "CAUSES",
  "APPLIES_TO",
  "CONTRASTS_WITH",
  "EXAMPLE_OF",
  "MEASURED_BY",
  "DISCOVERED_BY",
] as const;

export const getRelatedByGraph = cache(async (entityId: string, take = 3) => {
  const edges = await prisma.relationship.findMany({
    where: {
      relType: { in: [...LATERAL_RELATIONS] },
      OR: [{ fromEntityId: entityId }, { toEntityId: entityId }],
    },
    orderBy: { weight: "desc" },
    // Lấy dư rồi lọc: một cạnh có thể trỏ tới entity chưa có bài viết
    take: take * 3,
    select: {
      fromEntityId: true,
      fromEntity: {
        select: { articles: { where: PUBLISHED, select: articleCardSelect, take: 1 } },
      },
      toEntity: {
        select: { articles: { where: PUBLISHED, select: articleCardSelect, take: 1 } },
      },
    },
  });

  const seen = new Set<string>();
  const related: ArticleCard[] = [];

  for (const edge of edges) {
    // Lấy đầu kia của cạnh, bất kể hướng
    const other =
      edge.fromEntityId === entityId ? edge.toEntity : edge.fromEntity;
    const article = other.articles[0];
    if (!article || seen.has(article.id)) continue;
    seen.add(article.id);
    related.push(article);
    if (related.length >= take) break;
  }

  return related;
});

/**
 * Bài liên quan dùng cho trang bài viết: ưu tiên graph, thiếu thì bù bằng
 * tag/category như trước.
 *
 * Graph cho ra quan hệ có chủ đích do biên tập viên khẳng định; tag/category
 * chỉ cho ra "cùng chủ đề". Bài chưa gắn entity vẫn chạy được như cũ, nên
 * không cần backfill toàn bộ dữ liệu trước khi triển khai.
 */
export async function getRelatedForArticle(
  article: { id: string; categoryId: string; entityId: string | null },
  tagIds: string[],
  take = 3,
) {
  const fromGraph = article.entityId
    ? await getRelatedByGraph(article.entityId, take)
    : [];

  if (fromGraph.length >= take) return fromGraph;

  const fallback = await getRelatedArticles(
    article.id,
    article.categoryId,
    tagIds,
    take - fromGraph.length,
  );

  const seen = new Set(fromGraph.map((a) => a.id));
  return [...fromGraph, ...fallback.filter((a) => !seen.has(a.id))];
}
