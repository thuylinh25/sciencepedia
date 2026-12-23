import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { toolImage } from "@/lib/tools-index";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { EarthIntelligenceExperience } from "@/components/earth-intelligence/earth-intelligence-experience";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";
import { ToolBreadcrumb } from "@/components/tools/tool-breadcrumb";
import { FurtherReading } from "@/components/article/further-reading";
import { TOOL_ARTICLE_MATCH } from "@/lib/related-tools";

/** Khối Đọc thêm lấy bài từ DB; dữ liệu AlphaEarth là tài sản tĩnh. */
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "earthIntelligence" });
  return buildMetadata({
    title: t("title"),
    description: t("metaDescription"),
    path: "/earth-intelligence",
    image: toolImage("/earth-intelligence"),
    locale: locale as Locale,
  });
}

export default async function EarthIntelligencePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("earthIntelligence");

  const explanations = [
    { title: t("whatTitle"), body: t("whatBody") },
    { title: t("howTitle"), body: t("howBody") },
    { title: t("limitsTitle"), body: t("limitsBody") },
  ];

  return (
    <div className="container-page py-6 lg:py-8">
      <ToolViewTracker toolId="earth-intelligence" />
      <JsonLd
        data={toolJsonLd({
          title: t("title"),
          description: t("metaDescription"),
          url: absoluteUrl(`/${locale}/earth-intelligence`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            {
              name: locale === "en" ? "Tools" : "Công cụ",
              url: absoluteUrl(`/${locale}/tools`),
            },
            {
              name: t("title"),
              url: absoluteUrl(`/${locale}/earth-intelligence`),
            },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />
      <ToolBreadcrumb href="/earth-intelligence" className="mb-4" />

      <header className="mb-6 max-w-4xl">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-primary-strong">
          Sciencepedia Earth Intelligence
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">
          {t("headline")}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          {t("intro")}
        </p>
      </header>

      <EarthIntelligenceExperience locale={locale} />

      <section className="mt-10 grid gap-4 md:grid-cols-3" aria-label={t("methodologyLabel")}>
        {explanations.map((item) => (
          <article key={item.title} className="rounded-3xl border bg-card p-5">
            <h2 className="font-display text-lg font-bold">{item.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {item.body}
            </p>
          </article>
        ))}
      </section>

      <section className="mt-6 rounded-3xl border bg-card p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold">{t("sourceTitle")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {t("sourceBody")}
        </p>
        <p className="mt-3 text-sm font-medium">
          The AlphaEarth Foundations Satellite Embedding dataset is produced by
          Google and Google DeepMind.
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold">
          <a
            href="https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_SATELLITE_EMBEDDING_V1_ANNUAL"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-primary-strong hover:underline"
          >
            {t("datasetLink")} <ArrowRight className="size-4" aria-hidden />
          </a>
          <a
            href="https://developers.google.com/earth-engine/guides/aef_on_gcs_readme"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-primary-strong hover:underline"
          >
            {t("gcsLink")} <ArrowRight className="size-4" aria-hidden />
          </a>
          <Link
            href="/earth-climate"
            prefetch={false}
            className="inline-flex items-center gap-1 text-primary-strong hover:underline"
          >
            {t("climateLink")} <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link
            href="/earth-live"
            prefetch={false}
            className="inline-flex items-center gap-1 text-primary-strong hover:underline"
          >
            {t("earthLiveLink")} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>

      <FurtherReading
        spec={TOOL_ARTICLE_MATCH["/earth-intelligence"]}
        locale={locale}
      />
    </div>
  );
}
