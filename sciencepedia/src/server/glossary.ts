import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";

import { prisma } from "@/lib/prisma";
import type { Locale } from "@/i18n/routing";
import { pick } from "@/lib/i18n-content";
import { assetSrcSet } from "@/lib/image-variants";
import {
  extractGlossaryKeys,
  type GlossaryDetail,
  type GlossaryMap,
} from "@/lib/glossary";
import type { GlossaryIndexEntry } from "@/lib/glossary-index";

/**
 * Mục từ cho mọi `[[...]]` trong một bài — gọi LÚC RENDER TRÊN SERVER.
 *
 * Tooltip lấy định nghĩa từ props chứ không fetch khi rê chuột: định nghĩa ngắn
 * là nội dung, và nội dung phải có sẵn trong RSC payload của trang ISR (xem
 * "Không fetch nội dung phía client" ở CLAUDE.md). Rê chuột là tức thì, không
 * có spinner, không có request nào chạm DB theo lượt đọc.
 *
 * Lỗi thì trả về map rỗng: thuật ngữ khi đó hiện như chữ thường. Từ điển là
 * lớp phụ — một bảng chưa migrate hay một lần DB chập chờn không được phép làm
 * sập trang bài viết.
 */
// Toàn bộ mục từ chỉ vài chục hàng: đệm một lần rồi lọc trong bộ nhớ,
// thay vì một truy vấn Hyperdrive cho mỗi lượt render trang bài (bot
// quét sitemap nhân theo colo). Tag "glossary" gỡ đệm khi admin sửa.
const getGlossaryPreviewsCached = unstable_cache(
  async () =>
    prisma.glossaryTerm.findMany({
      select: {
        slug: true,
        term: true,
        termEn: true,
        shortDef: true,
        shortDefEn: true,
        aliases: true,
      },
    }),
  ["glossary-previews"],
  { revalidate: 3600, tags: ["glossary"] },
);

export async function getGlossaryForMarkdown(
  markdown: string,
  locale: Locale,
): Promise<GlossaryMap> {
  const keys = extractGlossaryKeys(markdown);
  if (keys.length === 0) return {};

  try {
    const wantedKeys = new Set(keys);
    const rows = (await getGlossaryPreviewsCached()).filter(
      (row) =>
        wantedKeys.has(row.slug) ||
        row.aliases.some((alias) => wantedKeys.has(alias)),
    );

    const wanted = new Set(keys);
    const map: GlossaryMap = {};

    for (const row of rows) {
      const preview = {
        slug: row.slug,
        term: pick(locale, row.term, row.termEn),
        definition: pick(locale, row.shortDef, row.shortDefEn),
      };
      // Slug chính thắng alias khi cùng một khoá trỏ về hai mục khác nhau
      for (const alias of row.aliases) {
        if (wanted.has(alias) && !map[alias]) map[alias] = preview;
      }
      if (wanted.has(row.slug)) map[row.slug] = preview;
    }

    return map;
  } catch (error) {
    console.error("[glossary] không tra được mục từ:", (error as Error).message);
    return {};
  }
}

export const getGlossarySlugs = cache(async () =>
  prisma.glossaryTerm.findMany({
    select: { slug: true, updatedAt: true },
    orderBy: { slug: "asc" },
  }),
);

/**
 * Tiêu đề mọi mục từ — cho nhóm "Công cụ & khái niệm" trên trang kết quả
 * tìm kiếm (kiểm toán 2026-12-08, C3): tìm kiếm bài viết không chạm được
 * tới thuật ngữ, nên trang /search khớp tĩnh ngay lúc render.
 *
 * Lỗi thì trả mảng rỗng, cùng luật với `getGlossaryForMarkdown`: từ điển là
 * lớp phụ, hỏng thì nhóm đích chỉ thiếu phần khái niệm — trang tìm kiếm
 * không được sập theo.
 */
const getGlossaryTermTitlesCached = unstable_cache(
  async () =>
    prisma.glossaryTerm.findMany({
      select: { slug: true, term: true, termEn: true },
      orderBy: { term: "asc" },
    }),
  ["glossary-term-titles"],
  { revalidate: 3600, tags: ["glossary"] },
);

export const getGlossaryTermTitles = cache(async () => {
  try {
    return await getGlossaryTermTitlesCached();
  } catch (error) {
    console.error(
      "[glossary] không đọc được tiêu đề thuật ngữ:",
      (error as Error).message,
    );
    return [];
  }
});

/**
 * Mọi mục từ cho trang mục lục `/glossary` (kiểm toán 2026-12-08, M1: trước
 * đây route mục lục không tồn tại, `/glossary` trả 200 rỗng — một
 * soft-404 — và 75 mục từ chỉ tới được qua link trực tiếp).
 *
 * Cùng bảng, cùng luật chọn ngôn ngữ (`pick`) với `getGlossaryDetail`, để
 * mục lục và trang chi tiết không bao giờ lệch nhau về tên hay định nghĩa.
 * `termAlt` là tên ở locale còn lại, để ô lọc trên mục lục khớp được cả hai
 * cách gọi như tìm kiếm của site vẫn làm.
 *
 * Lỗi thì trả mảng rỗng, cùng luật với các hàm từ điển khác: trang khi đó
 * hiện trạng thái trống thay vì sập.
 */
const getGlossaryIndexCached = unstable_cache(
  async (locale: Locale): Promise<GlossaryIndexEntry[]> => {
      const rows = await prisma.glossaryTerm.findMany({
        select: {
          slug: true,
          term: true,
          termEn: true,
          shortDef: true,
          shortDefEn: true,
          category: true,
        },
        orderBy: { term: "asc" },
      });
      return rows.map((row) => ({
        slug: row.slug,
        term: pick(locale, row.term, row.termEn),
        termAlt: locale === "vi" ? (row.termEn ?? row.term) : row.term,
        shortDef: pick(locale, row.shortDef, row.shortDefEn),
        category: row.category,
      }));
  },
  ["glossary-index"],
  { revalidate: 3600, tags: ["glossary"] },
);

// Lỗi nằm NGOÀI unstable_cache: DB chớp tắt không đóng băng mục lục rỗng.
export async function getGlossaryIndex(
  locale: Locale,
): Promise<GlossaryIndexEntry[]> {
  try {
    return await getGlossaryIndexCached(locale);
  } catch (error) {
    console.error(
      "[glossary] không đọc được mục lục:",
      (error as Error).message,
    );
    return [];
  }
}

const RELATED_LIMIT = 5;

/**
 * Chi tiết một mục từ, dùng chung cho modal (qua API) và trang
 * `/glossary/[slug]`, để hai nơi không bao giờ hiện hai phiên bản khác nhau.
 *
 * Bài liên quan, theo thứ tự tin cậy:
 *   1. bài trình bày đúng entity mà mục từ nối vào (knowledge graph)
 *   2. bài có dùng `[[thuật ngữ]]` trong thân bài
 *
 * Vế 2 là `ILIKE` trên `content` — quét tuần tự. Chấp nhận vì kết quả nằm sau
 * cache (ISR của trang, `s-maxage` của API), không chạy theo lượt đọc. Khi kho
 * lên hàng chục nghìn bài thì thay bằng bảng nối ghi lúc publish.
 */
export const getGlossaryDetail = unstable_cache(
  async (slug: string, locale: Locale): Promise<GlossaryDetail | null> => {
    /* `select` tường minh, không lấy cả hàng.
    
       Không phải để tiết kiệm băng thông — mà để trang công khai này không
       phụ thuộc vào những cột nó không dùng. Lần thêm `reviewedById` và
       `reviewedAt` (21/09) cho thấy vì sao: một `findUnique` không `select`
       đòi MỌI cột, nên giữa lúc code mới lên mà migration chưa chạy, mọi
       trang `/glossary/<slug>` sẽ trả P2022 — một cột không ai đọc làm chết
       một trang ai cũng đọc. */
    const row = await prisma.glossaryTerm.findUnique({
      where: { slug },
      select: {
        slug: true,
        term: true,
        termEn: true,
        shortDef: true,
        shortDefEn: true,
        fullDef: true,
        fullDefEn: true,
        category: true,
        image: true,
        imageCredit: true,
        entityId: true,
        entity: {
          select: { canonicalName: true, canonicalNameEn: true },
        },
        updatedAt: true,
      },
    });
    if (!row) return null;

    const needles = [row.term, row.termEn].filter(
      (name): name is string => Boolean(name && name.trim()),
    );

    const articles = await prisma.article.findMany({
      where: {
        status: "PUBLISHED",
        OR: [
          ...(row.entityId ? [{ entityId: row.entityId }] : []),
          ...needles.flatMap((name) => [
            { content: { contains: `[[${name}`, mode: "insensitive" as const } },
            { contentEn: { contains: `[[${name}`, mode: "insensitive" as const } },
          ]),
        ],
      },
      orderBy: { publishedAt: "desc" },
      take: RELATED_LIMIT * 2,
      select: { slug: true, title: true, titleEn: true, entityId: true },
    });

    // Bài của entity lên đầu; `sort` ổn định nên phần còn lại giữ thứ tự ngày
    const related = articles
      .sort(
        (a, b) =>
          Number(b.entityId === row.entityId && row.entityId !== null) -
          Number(a.entityId === row.entityId && row.entityId !== null),
      )
      .slice(0, RELATED_LIMIT)
      .map((article) => ({
        slug: article.slug,
        title: pick(locale, article.title, article.titleEn),
      }));

    const full = pick(locale, row.fullDef ?? "", row.fullDefEn);

    return {
      slug: row.slug,
      term: pick(locale, row.term, row.termEn),
      shortDef: pick(locale, row.shortDef, row.shortDefEn),
      paragraphs: full
        .split(/\n\s*\n/)
        .map((paragraph) => paragraph.trim())
        .filter(Boolean),
      category: row.category,
      // `srcSet` dựng trên server: bản kê biến thể ảnh nặng ~20 KB, không đáng
      // gửi xuống client chỉ để modal tự tính.
      image: row.image
        ? { ...(assetSrcSet(row.image) ?? { src: row.image }), credit: row.imageCredit }
        : null,
      related,
      entity: row.entity
        ? {
            name: pick(locale, row.entity.canonicalName, row.entity.canonicalNameEn),
            articleSlug:
              articles.find(
                (article) => article.entityId !== null && article.entityId === row.entityId,
              )?.slug ?? null,
          }
        : null,
      updatedAt: row.updatedAt.toISOString(),
    };
  },
  ["glossary-detail"],
  { revalidate: 3600, tags: ["glossary", "articles"] },
);
