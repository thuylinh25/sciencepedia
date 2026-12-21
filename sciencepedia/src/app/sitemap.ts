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
import { fetchSitemapDataOrThrow } from "@/lib/sitemap-fetch";
import { MODEL_SITEMAP_ENTRIES, TOOL_SITEMAP_ENTRIES } from "@/lib/sitemap-tools";
import { SERIES } from "@/lib/series";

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

    /* Series khoa học: mục lục + từng lộ trình, suy ra từ định nghĩa
       series trong mã — thêm series mới là sitemap tự có, không chép tay. */
    ...entry("/series", { priority: 0.8, lastModified: latest }),
    ...SERIES.flatMap((series) =>
      entry(`/series/${series.slug}`, {
        priority: 0.7,
        lastModified: latest,
      }),
    ),

    /* Mọi công cụ trong registry `SITE_TOOLS` — suy ra từ registry qua
       `TOOL_SITEMAP_ENTRIES` (xem `src/lib/sitemap-tools.ts`), KHÔNG viết
       tay ở đây nữa. Bản viết tay đã bỏ sót `/night-sky` (kiểm toán
       2026-12-08, C4): một trang nằm trong điều hướng mà vắng mặt trong
       sitemap là một mâu thuẫn tự mình tạo ra, và danh sách chép tay thứ
       hai thì sớm muộn cũng lệch khỏi registry. */
    ...TOOL_SITEMAP_ENTRIES.flatMap(({ href, changeFrequency, priority }) =>
      entry(href, { changeFrequency, priority }),
    ),

    /* Mục lục công cụ duy nhất, hai chế độ xem (P1-2 gộp `/models` cũ
       vào đây): theo lĩnh vực và Thư viện mô hình. Cả hai đều là trang
       đích thật có canonical riêng nên cả hai vào sitemap; `/models`
       không còn ở đây nữa — nó 301 về chế độ xem mô hình. */
    ...entry("/tools", { changeFrequency: "weekly", priority: 0.8 }),
    ...entry("/tools?view=models", {
      changeFrequency: "monthly",
      priority: 0.6,
    }),

    /* 32 mô hình Thế giới vi mô — suy ra từ `MICRO_MODELS` qua
       `MODEL_SITEMAP_ENTRIES`, KHÔNG chép tay nữa: bản chép tay thiếu
       5 mô hình mới nhất. Chỉ `/micro-world/chromosome` (route vệ tinh
       ngoài registry mô hình) còn liệt kê tay ngay dưới. */
    ...MODEL_SITEMAP_ENTRIES.flatMap(({ href, changeFrequency, priority }) =>
      entry(href, { changeFrequency, priority }),
    ),
    ...entry("/micro-world/chromosome", { changeFrequency: "monthly", priority: 0.6 }),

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

/**
 * ISR 1 giờ: sitemap 634 URL + 5 truy vấn CSDL, trước đây không khai
 * revalidate nên mỗi lượt bot ghé là một lần sinh lại toàn bộ trên Worker
 * (CPU free tier ~10ms/request, chạm giới hạn 100+ lần/ngày 21/12/2026).
 * Bài mới vào sitemap chậm tối đa 1 giờ — changeFrequency đã khai weekly.
 */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Hỏng CSDL thì ném lỗi (xem src/lib/sitemap-fetch.ts): bản trước xuất
  // sitemap tĩnh 136/592 URL với 200 khi Cloudflare thiếu secret — máy
  // tìm kiếm đọc đó là "site đã xoá 456 trang". Ném lỗi để ISR giữ bản
  // đầy đủ gần nhất, build thì hỏng ồn ào.
  const [articles, categories, tags, untranslated] =
    await fetchSitemapDataOrThrow("bài viết/danh mục/tag", () =>
      Promise.all([
        getPublishedSlugs(),
        getAllCategories(),
        getAllTags(),
        getUntranslatedSlugs(),
      ]),
    );

  const modified = (a: { updatedAt: Date; publishedAt: Date | null }) =>
    a.updatedAt ?? a.publishedAt;
  const latest = articles.reduce<Date | undefined>(
    (max, a) => (!max || modified(a) > max ? modified(a) : max),
    undefined,
  );

  // Thuật ngữ cũng theo cùng luật: hỏng thì ném, không lặng lẽ bỏ 152 URL
  // khỏi sitemap. Bảng thuật ngữ đã migrate và đang phục vụ production;
  // nếu nó hỏng thật thì đó là sự cố cần thấy, không phải cần giấu.
  const glossary = await fetchSitemapDataOrThrow("thuật ngữ", () =>
    getGlossarySlugs(),
  );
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
