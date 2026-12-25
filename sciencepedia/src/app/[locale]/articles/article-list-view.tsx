import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import { listArticles } from "@/server/queries";
import { SectionHeading } from "@/components/section-heading";
import { ArticleGrid } from "@/components/article/article-grid";
import { ArticleFilters } from "@/components/article/article-filters";
import { parseArticleType, parseReadingBucket } from "@/lib/article-type";
import { Pagination } from "@/components/pagination";
import { PageShell } from "@/components/page-shell";
import { Link } from "@/i18n/navigation";
import { Tags } from "lucide-react";

export const PER_PAGE = 12;

/**
 * Thân trang danh sách bài viết, dùng chung cho ba route:
 * `/articles` và `/articles/page/N` (tĩnh, lấy từ kho R2) và
 * `/articles/filter` (có bộ lọc, dựng theo yêu cầu). Người đọc chỉ thấy
 * `/articles?…` — xem `rewrites()` trong next.config.ts.
 */
export async function articleListMetadata({
  locale,
  requestedPage,
}: {
  locale: string;
  requestedPage: number;
}): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "nav" });
  const tSite = await getTranslations({ locale, namespace: "site" });

  return buildMetadata({
    title: t("articles"),
    description: tSite("description"),
    path: "/articles",
    locale: locale as Locale,
    page: requestedPage,
  });
}

export async function ArticleListView({
  locale,
  requestedPage,
  sort,
  type: rawType,
  reading: rawReading,
}: {
  locale: string;
  requestedPage: number;
  sort?: string;
  type?: string;
  reading?: string;
}) {
  setRequestLocale(locale);

  const type = parseArticleType(rawType);
  const reading = parseReadingBucket(rawReading);

  const t = await getTranslations("nav");
  const tHome = await getTranslations("home");
  const tTag = await getTranslations("tag");

  // `page` trả về đã được kẹp vào khoảng trang thật sự có bài
  const { items, page, totalPages } = await listArticles({
    page: requestedPage,
    perPage: PER_PAGE,
    sort: sort === "popular" ? "popular" : "newest",
    articleType: type,
    reading,
  });

  return (
    <PageShell>
      <SectionHeading as="h1" title={t("articles")} subtitle={tHome("latestSubtitle")} />
      {/* IA-12 (audit UX 2026-12-15): trục chủ đề (/tags) trước đây chỉ
          vào được từ footer — đặt cửa ngay cạnh bộ lọc bài viết, nơi
          người đọc đang chọn cách duyệt, thay vì thêm vào menu đã đầy. */}
      <div className="mb-4">
        <Link
          href="/tags"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          <Tags aria-hidden className="size-4 text-primary-strong" />
          {tTag("allTags")}
        </Link>
      </div>
      <ArticleFilters type={type} reading={reading} sort={sort} />
      <ArticleGrid articles={items} locale={locale as Locale} headingLevel={2} priorityCount={1} />
      <Pagination
        page={page}
        totalPages={totalPages}
        perPage={PER_PAGE}
        itemsOnPage={items.length}
        basePath="/articles"
        extraQuery={{ sort, type, reading }}
        className="mt-14"
      />
    </PageShell>
  );
}
