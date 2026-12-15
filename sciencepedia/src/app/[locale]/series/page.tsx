import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { SERIES } from "@/lib/series";
import { pick } from "@/lib/i18n-content";
import {
  breadcrumbJsonLd,
  buildMetadata,
  collectionPageJsonLd,
} from "@/lib/seo";
import { absoluteUrl } from "@/lib/utils";
import { getArticlesBySlugs } from "@/server/queries";
import { JsonLd } from "@/components/json-ld";
import { Breadcrumb } from "@/components/breadcrumb";
import { SeriesCardGrid } from "@/components/series/series-client";
import { OrganizationNote } from "@/components/organization-note";
import { ContinueLearning } from "@/components/continue-learning";
import { PageShell } from "@/components/page-shell";
import { MICRO_MODELS } from "@/lib/micro-world";

export const revalidate = 600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "series" });

  return buildMetadata({
    title: t("title"),
    description: t("metaDescription", { count: SERIES.length }),
    path: "/series",
    locale: locale as Locale,
    image: SERIES[0].coverImage,
  });
}

export default async function SeriesIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc = locale as Locale;
  const t = await getTranslations("series");
  const tCommon = await getTranslations("common");
  const tOrg = await getTranslations("organization");
  const url = absoluteUrl(`/${locale}/series`);

  // Số bài trên thẻ đếm từ bài PUBLISHED truy vấn được, không chép cứng:
  // một bài bị gỡ khỏi kho thì số trên thẻ tự giảm theo.
  let published = new Set<string>();
  try {
    const rows = await getArticlesBySlugs(
      SERIES.flatMap((series) => series.articleSlugs),
    );
    published = new Set(rows.map((row) => row.slug));
  } catch (error) {
    console.warn(
      "[series] không nạp được danh mục bài:",
      (error as Error).message,
    );
    published = new Set(SERIES.flatMap((series) => series.articleSlugs));
  }

  const cards = SERIES.map((series) => ({
    slug: series.slug,
    title: pick(loc, series.title, series.titleEn),
    description: pick(loc, series.description, series.descriptionEn),
    coverImage: series.coverImage,
    articleSlugs: series.articleSlugs.filter((slug) => published.has(slug)),
  })).filter((card) => card.articleSlugs.length > 0);

  return (
    <PageShell>
      <JsonLd
        data={collectionPageJsonLd({
          name: t("title"),
          description: t("metaDescription", { count: cards.length }),
          url,
          locale: loc,
          items: cards.map((card) => ({
            name: card.title,
            url: absoluteUrl(`/${locale}/series/${card.slug}`),
          })),
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
          { name: t("title"), url },
        ])}
      />

      <Breadcrumb
        items={[{ label: tCommon("home"), href: "/" }, { label: t("title") }]}
      />

      <div className="mt-6 mb-10">
        <p className="text-sm font-bold tracking-[0.14em] text-accent uppercase">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
          {t("intro")}
        </p>
        <span className="mt-5 block h-1 w-14 rounded-full bg-accent" />
      </div>

      {/* IA-02: Series là trục lộ trình, khác danh mục/lĩnh vực/thế giới. */}
      <OrganizationNote
        text={tOrg("seriesNote")}
        links={[
          { href: "/categories", label: tOrg("browseCategories") },
          { href: "/tools", label: tOrg("browseTools") },
        ]}
      />

      {/* IA-04: đang học dở ở đầu trang lộ trình. */}
      <div className="mb-8">
        <ContinueLearning
          hideWhenEmpty
          microTotal={MICRO_MODELS.length}
          series={cards.map((card) => ({
            slug: card.slug,
            title: card.title,
            articleSlugs: card.articleSlugs,
          }))}
        />
      </div>

      <SeriesCardGrid series={cards} />

      <p className="mt-8 text-xs text-muted-foreground">
        {t("progressStorageNote")}
      </p>
    </PageShell>
  );
}
