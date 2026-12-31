import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { SERIES, getSeries } from "@/lib/series";
import { pick } from "@/lib/i18n-content";
import {
  breadcrumbJsonLd,
  buildMetadata,
  collectionPageJsonLd,
} from "@/lib/seo";
import { absoluteUrl, plainSummary } from "@/lib/utils";
import { getArticlesBySlugs } from "@/server/queries";
import { JsonLd } from "@/components/json-ld";
import { Breadcrumb } from "@/components/breadcrumb";
import { SeriesDetail } from "@/components/series/series-client";

export const revalidate = 86400;

export function generateStaticParams() {
  return SERIES.map((series) => ({ slug: series.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const series = getSeries(slug);
  if (!series) {
    return { title: "404", robots: { index: false, follow: false } };
  }
  const loc = locale as Locale;

  return buildMetadata({
    title: pick(loc, series.title, series.titleEn),
    description: pick(loc, series.description, series.descriptionEn),
    path: `/series/${series.slug}`,
    locale: loc,
    image: series.coverImage,
    imageAlt: pick(loc, series.title, series.titleEn),
  });
}

export default async function SeriesDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const series = getSeries(slug);
  if (!series) notFound();

  const loc = locale as Locale;
  const t = await getTranslations("series");
  const tCommon = await getTranslations("common");
  const title = pick(loc, series.title, series.titleEn);
  const description = pick(loc, series.description, series.descriptionEn);
  const url = absoluteUrl(`/${locale}/series/${series.slug}`);

  const rows = await getArticlesBySlugs(series.articleSlugs);
  const bySlug = new Map(rows.map((row) => [row.slug, row]));
  // Thứ tự đọc là của định nghĩa series, không phải thứ tự CSDL trả về;
  // bài không còn PUBLISHED tự rơi khỏi lộ trình.
  const articles = series.articleSlugs
    .map((articleSlug) => bySlug.get(articleSlug))
    .filter((row) => row !== undefined)
    .map((row) => ({
      slug: row.slug,
      title: pick(loc, row.title, row.titleEn),
      summary: plainSummary(pick(loc, row.summary, row.summaryEn)),
      readingTime: row.readingTime,
      coverImage: row.coverImage,
    }));

  const totalMinutes = articles.reduce(
    (sum, article) => sum + article.readingTime,
    0,
  );
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const totalReadingLabel =
    hours === 0
      ? t("minutes", { count: minutes })
      : minutes === 0
        ? t("hours", { hours })
        : t("hoursMinutes", { hours, minutes });

  return (
    <div className="container-page page-pad">
      <JsonLd
        data={collectionPageJsonLd({
          name: title,
          description,
          url,
          locale: loc,
          items: articles.map((article) => ({
            name: article.title,
            url: absoluteUrl(`/${locale}/articles/${article.slug}`),
          })),
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
          {
            name: t("title"),
            url: absoluteUrl(`/${locale}/series`),
          },
          { name: title, url },
        ])}
      />

      <Breadcrumb
        items={[
          { label: tCommon("home"), href: "/" },
          { label: t("title"), href: "/series" },
          { label: title },
        ]}
      />

      <div className="mt-6">
        <SeriesDetail
          title={title}
          description={description}
          coverImage={series.coverImage}
          coverCredit={pick(loc, series.coverCredit, series.coverCreditEn)}
          articles={articles}
          totalMinutes={totalMinutes}
          totalReadingLabel={totalReadingLabel}
        />
      </div>

      <p className="mt-10 text-sm">
        <Link
          href="/series"
          className="inline-flex min-h-11 items-center font-medium text-primary-strong hover:underline"
        >
          ← {t("title")}
        </Link>
      </p>
    </div>
  );
}
