import type { MetadataRoute } from "next";

import { routing, type Locale } from "@/i18n/routing";
import { absoluteUrl } from "@/lib/utils";
import {
  getAllCategories,
  getAllTags,
  getPublishedSlugs,
  getUntranslatedSlugs,
} from "@/server/queries";
import { getGlossarySlugs } from "@/server/glossary";
import { TOOL_SITEMAP_ENTRIES } from "@/lib/sitemap-tools";

/**
 * Sinh cả hai bản ngôn ngữ cho mỗi đường dẫn, kèm hreflang alternates.
 *
 * `lastModified` chỉ có khi biết THẬT (mốc sửa trong CSDL). Bản trước điền
 * `new Date()` cho mọi trang còn lại: sitemap đổi ở mỗi lượt tái dựng ISR dù
 * không gì đổi (một ISR Write vô ích mỗi 10 phút), và lastmod "luôn là bây giờ"
 * là tín hiệu sai mà Google học cách bỏ qua. Thiếu thì bỏ trống — đúng chuẩn.
 */
function entry(
  path: string,
  options: {
    lastModified?: Date;
    changeFrequency?: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority?: number;
    /// Bài chưa dịch chỉ có bản `vi` — cùng điều kiện với `buildMetadata`
    locales?: readonly Locale[];
  } = {},
): MetadataRoute.Sitemap {
  const locales = options.locales ?? routing.locales;
  return locales.map((locale) => ({
    url: absoluteUrl(`/${locale}${path === "/" ? "" : path}`),
    ...(options.lastModified ? { lastModified: options.lastModified } : {}),
    changeFrequency: options.changeFrequency ?? "weekly",
    priority: options.priority ?? 0.6,
    alternates: {
      languages: Object.fromEntries(
        locales.map((code) => [
          code,
          absoluteUrl(`/${code}${path === "/" ? "" : path}`),
        ]),
      ),
    },
  }));
}

/**
 * `latest` = mốc sửa của bài mới nhất — thứ thật sự làm các trang danh sách
 * (trang chủ, /articles, /categories, /tags) đổi nội dung. Không có (CSDL
 * không với tới) thì để trống.
 */
function staticEntries(latest?: Date, glossaryLatest?: Date): MetadataRoute.Sitemap {
  return [
    ...entry("/", {
      changeFrequency: "daily",
      priority: 1,
      lastModified: latest,
    }),
    ...entry("/articles", {
      changeFrequency: "daily",
      priority: 0.9,
      lastModified: latest,
    }),
    ...entry("/categories", { priority: 0.8, lastModified: latest }),
    ...entry("/tags", { priority: 0.5, lastModified: latest }),

    /* Mục lục từ điển. Trang chi tiết từng thuật ngữ được liệt kê riêng ở
       khối glossary của hàm chính; bản thân trang mục lục thuộc nhóm tĩnh
       này, với `lastModified` là mốc sửa của thuật ngữ mới nhất — thứ thật
       sự làm nội dung của nó đổi (kiểm toán 2026-12-08, M1). */
    ...entry("/glossary", { priority: 0.7, lastModified: glossaryLatest }),

    /* Mọi công cụ trong registry `SITE_TOOLS` — suy ra từ registry qua
       `TOOL_SITEMAP_ENTRIES` (xem `src/lib/sitemap-tools.ts`), KHÔNG viết
       tay ở đây nữa. Bản viết tay đã bỏ sót `/night-sky` (kiểm toán
       2026-12-08, C4): một trang nằm trong điều hướng mà vắng mặt trong
       sitemap là một mâu thuẫn tự mình tạo ra, và danh sách chép tay thứ
       hai thì sớm muộn cũng lệch khỏi registry. */
    ...TOOL_SITEMAP_ENTRIES.flatMap(({ href, changeFrequency, priority }) =>
      entry(href, { changeFrequency, priority }),
    ),

    /* Trang vệ tinh của hub Thế giới vi mô: không đứng một mình trong
       registry công cụ nên vẫn liệt kê tay ở đây và ngay dưới. */
    ...entry("/animal-cell", { changeFrequency: "monthly", priority: 0.7 }),
    ...entry("/micro-world/red-blood-cell", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/neuron", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/cardiac-muscle", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/skeletal-muscle", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/smooth-muscle", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/sperm", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/white-blood-cell", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/platelet", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/lymphocyte", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/monocyte", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/eosinophil", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/basophil", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/macrophage", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/rod-cell", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/osteocyte", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/egg-cell", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/dna", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/chromosome", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/hemoglobin", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/insulin", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/antibody", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/spike-protein", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/ribosome", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/atp-synthase", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/nucleosome", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/astrocyte", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/micro-world/oligodendrocyte", { changeFrequency: "monthly", priority: 0.6 }),
    ...entry("/models", { changeFrequency: "monthly", priority: 0.6 }),

    /* Liên hệ: ưu tiên thấp, gần như không đổi, nhưng phải có mặt vì nó là
       một trong ba trang mà bên xét duyệt ứng dụng đi tìm — cùng nhóm với
       /privacy và /terms bên dưới. */
    ...entry("/contact", { changeFrequency: "yearly", priority: 0.4 }),
    // `/earth-live` nằm trong khối công cụ suy ra ở trên (daily — xem
    // `sitemap-tools.ts`), không khai lại ở đây để khỏi trùng URL.

    /* KHÔNG có trong sitemap, và đó là chủ ý:
         /login /register /forgot-password /reset-password — đã noindex
         /profile /bookmarks /admin                        — cần đăng nhập
         /search                                           — trang kết quả
         /random                                           — chuyển hướng
       Thêm bất kỳ route nào ở trên vào đây là mời Google lập chỉ mục một
       trang trống hoặc một trang riêng tư. */

    /* Hai trang pháp lý. Ưu tiên thấp và gần như không đổi, nhưng PHẢI có
       mặt: bên xét duyệt ứng dụng (Facebook, Google) tự tìm chúng bằng máy,
       và một URL chính sách chỉ sống trong footer thì khó chứng minh là công
       khai hơn hẳn một URL nằm trong sitemap. */
    // Giới thiệu + chính sách biên tập: trang Google đọc để biết ai đứng sau
    // nội dung, nên ưu tiên cao hơn hai trang pháp lý.
    ...entry("/privacy", { changeFrequency: "yearly", priority: 0.3 }),
    ...entry("/terms", { changeFrequency: "yearly", priority: 0.3 }),
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let articles: Awaited<ReturnType<typeof getPublishedSlugs>> = [];
  let categories: Awaited<ReturnType<typeof getAllCategories>> = [];
  let tags: Awaited<ReturnType<typeof getAllTags>> = [];
  let untranslated = new Set<string>();

  try {
    [articles, categories, tags, untranslated] = await Promise.all([
      getPublishedSlugs(),
      getAllCategories(),
      getAllTags(),
      getUntranslatedSlugs(),
    ]);
  } catch (error) {
    // Không có DB lúc build thì vẫn xuất sitemap với các trang tĩnh
    console.warn("[sitemap] không đọc được dữ liệu:", (error as Error).message);
    return staticEntries();
  }

  const modified = (a: { updatedAt: Date; publishedAt: Date | null }) =>
    a.updatedAt ?? a.publishedAt;
  const latest = articles.reduce<Date | undefined>(
    (max, a) => (!max || modified(a) > max ? modified(a) : max),
    undefined,
  );

  // Try riêng: bảng thuật ngữ hỏng (chưa migrate) không được kéo mất cả phần
  // bài viết ra khỏi sitemap.
  const glossary = await getGlossarySlugs().catch((error: Error) => {
    console.warn("[sitemap] không đọc được thuật ngữ:", error.message);
    return [];
  });
  const glossaryLatest = glossary.reduce<Date | undefined>(
    (max, term) => (!max || term.updatedAt > max ? term.updatedAt : max),
    undefined,
  );

  return [
    ...glossary.flatMap((term) =>
      entry(`/glossary/${term.slug}`, {
        lastModified: term.updatedAt,
        changeFrequency: "monthly",
        priority: 0.5,
      }),
    ),

    ...staticEntries(latest, glossaryLatest),

    ...articles.flatMap((article) =>
      entry(`/articles/${article.slug}`, {
        lastModified: modified(article),
        changeFrequency: "monthly",
        priority: 0.8,
        // Bản `/en` chưa dịch là bản sao tiếng Việt, canonical đã trỏ về `/vi`
        locales: untranslated.has(article.slug) ? ["vi"] : undefined,
      }),
    ),

    // Danh mục trống đã noindex (xem categories/[slug]) — sitemap không mời
    // Google vào trang mà chính trang đó bảo đừng lập chỉ mục.
    ...categories
      .filter((category) => category._count.articles > 0)
      .flatMap((category) =>
        entry(`/categories/${category.slug}`, {
          priority: 0.7,
          lastModified: category.updatedAt,
        }),
      ),

    // `Tag` không có cột `updatedAt` — lastmod bỏ trống thay vì bịa.
    ...tags.flatMap((tag) => entry(`/tags/${tag.slug}`, { priority: 0.4 })),
  ];
}
