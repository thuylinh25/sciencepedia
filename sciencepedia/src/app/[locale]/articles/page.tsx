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

const PER_PAGE = 12;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const { page } = await searchParams;
  const t = await getTranslations({ locale, namespace: "nav" });
  const tSite = await getTranslations({ locale, namespace: "site" });

  return buildMetadata({
    title: t("articles"),
    description: tSite("description"),
    path: "/articles",
    locale: locale as Locale,
    page: Math.max(1, Number(page) || 1),
  });
}

export default async function ArticlesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    page?: string;
    sort?: string;
    type?: string;
    reading?: string;
  }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const { page: rawPage, sort, type: rawType, reading: rawReading } =
    await searchParams;
  const type = parseArticleType(rawType);
  const reading = parseReadingBucket(rawReading);

  const t = await getTranslations("nav");
  const tHome = await getTranslations("home");

  // `page` trả về đã được kẹp vào khoảng trang thật sự có bài
  const { items, page, totalPages } = await listArticles({
    page: Math.max(1, Number(rawPage) || 1),
    perPage: PER_PAGE,
    sort: sort === "popular" ? "popular" : "newest",
    articleType: type,
    reading,
  });

  return (
    <PageShell>
      <SectionHeading as="h1" title={t("articles")} subtitle={tHome("latestSubtitle")} />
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
