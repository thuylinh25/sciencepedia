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

      <section className="relative overflow-hidden rounded-[1.6rem] bg-[radial-gradient(56rem_32rem_at_18%_-10%,rgba(14,58,69,0.95),transparent_60%),radial-gradient(50rem_31rem_at_96%_0,rgba(27,42,82,0.9),transparent_55%),linear-gradient(180deg,#071422,#050b14)] px-5 py-7 text-white shadow-overlay sm:px-8 sm:py-9 lg:px-10 lg:py-10">
        <header className="max-w-3xl">
          <p className="flex items-center gap-3 text-xs font-extrabold uppercase tracking-[0.22em] text-teal-300">
            <span className="h-0.5 w-8 bg-[#ffd84d]" aria-hidden />
            Earth Intelligence · AlphaEarth Foundations
          </p>
          <h1 className="mt-3.5 font-display text-4xl font-bold leading-[1.04] tracking-tight sm:text-5xl">
            {t("headlineBefore")}
            <em className="text-[#ffd84d]">{t("headlineAccent")}</em>
            {t("headlineAfter")}
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-300">
            {t("introShort")}
          </p>
        </header>

        <div className="mt-7">
          <EarthIntelligenceExperience locale={locale} />
        </div>
      </section>

      <section
        className="grid gap-8 py-12 md:grid-cols-[17.5rem_1fr_1fr_1fr] md:gap-9 lg:py-14"
        aria-label={t("methodologyLabel")}
      >
        <h2 className="font-display text-3xl font-bold leading-tight tracking-tight">
          {t("methodologyHeading")}
        </h2>
        {explanations.map((item) => (
          <article key={item.title}>
            <h3 className="font-display text-lg font-bold">{item.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {item.body}
            </p>
          </article>
        ))}
      </section>

      <section className="border-t py-7">
        <div className="grid gap-5 lg:grid-cols-[17.5rem_1fr] lg:gap-9">
          <h2 className="font-display text-2xl font-bold">{t("sourceTitle")}</h2>
          <div>
            <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
              {t("sourceBody")}
            </p>
            <p className="mt-3 text-sm font-medium">
              The AlphaEarth Foundations Satellite Embedding dataset is produced by
              Google and Google DeepMind.
            </p>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold">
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
          </div>
        </div>
      </section>

      <FurtherReading
        spec={TOOL_ARTICLE_MATCH["/earth-intelligence"]}
        locale={locale}
      />
    </div>
  );
}
