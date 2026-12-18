import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { toolImage } from "@/lib/tools-index";
import { MICRO_MODELS } from "@/lib/micro-world";
import { JourneyCard } from "@/components/journey-card";
import { JourneysRail } from "@/components/micro-world/journeys-rail";
import { HubBrowser } from "@/components/micro-world/hub-browser";
import { ExploredCounter } from "@/components/micro-world/visited";
import { JOURNEYS } from "@/lib/journeys";
import { SITE_TOOLS } from "@/lib/site-tools";
import { getPublishedArticleTitles } from "@/server/queries";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";
import { ArrowDown, Boxes, Route } from "lucide-react";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "microWorld" });

  return buildMetadata({
    title: t("title"),
    description: t("metaDescription"),
    path: "/micro-world",
    image: toolImage("/micro-world"),
    locale: locale as Locale,
  });
}

export default async function MicroWorldPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("microWorld");
  const tNav = await getTranslations("nav");
  const liveCount = MICRO_MODELS.filter(
    (m) => m.status === "live" && m.href,
  ).length;

  // Hành trình khám phá (H5): bước bài viết chỉ hiện khi bài ĐÃ XUẤT
  // BẢN — lọc slug ứng viên qua DB ở đây, như trang Tế bào động vật.
  const journeyArticleSlugs = [
    ...new Set(
      JOURNEYS.flatMap((j) =>
        j.steps
          .filter((s) => s.kind === "article")
          .map((s) => (s.kind === "article" ? s.slug : "")),
      ).filter(Boolean),
    ),
  ];
  const journeyArticleRows = await getPublishedArticleTitles(
    journeyArticleSlugs,
  );
  const journeyArticleTitles = new Map(
    journeyArticleRows.map((row) => [
      row.slug,
      locale === "en" ? (row.titleEn ?? row.title) : row.title,
    ]),
  );
  const journeyToolLabels = new Map(
    SITE_TOOLS.map((tool) => [tool.href as string, tNav(tool.navKey)]),
  );

  return (
    <div className="container-page py-8">
      <ToolViewTracker toolId="micro-world" />
      <JsonLd
        data={toolJsonLd({
          title: t("title"),
          description: t("metaDescription"),
          url: absoluteUrl(`/${locale}/micro-world`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            { name: t("title"), url: absoluteUrl(`/${locale}/micro-world`) },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />

      <header className="mb-6">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">{t("subtitle")}</p>
        <ExploredCounter total={liveCount} />
        {/* Hai lối khám phá (tái cấu trúc 2026-12-18): đi theo hành
            trình có sẵn, hoặc tự chọn từng mô hình trong thư viện.
            Hai thẻ neo xuống đúng hai mục phía dưới. */}
        <nav
          aria-label={t("pathsLabel")}
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <a
            href="#journeys"
            className="group flex min-h-11 items-start gap-3 rounded-3xl border bg-card p-4 shadow-raised transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:p-5"
          >
            <Route className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 font-display text-lg font-bold">
                {t("journeysTitle")}
                <ArrowDown
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-y-0.5"
                  aria-hidden
                />
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                {t("pathJourneysDesc")}
              </span>
            </span>
          </a>
          <a
            href="#library"
            className="group flex min-h-11 items-start gap-3 rounded-3xl border bg-card p-4 shadow-raised transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:p-5"
          >
            <Boxes className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 font-display text-lg font-bold">
                {t("libraryTitle")}
                <ArrowDown
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-y-0.5"
                  aria-hidden
                />
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                {t("pathLibraryDesc", { count: MICRO_MODELS.length })}
              </span>
            </span>
          </a>
        </nav>
      </header>

      {/* Mục 1 — Hành trình khám phá: luôn hiện, độc lập với tìm/lọc. */}
      <JourneysRail
        locale={locale}
        heading={t("journeysTitle")}
        intro={t("journeysIntro")}
        thematicHeading={t("thematicJourneysTitle")}
        articleTitles={journeyArticleTitles}
        toolLabels={journeyToolLabels}
      />

      {/* Mục 2 — Thư viện mô hình 3D: tìm/lọc chỉ sống trong mục này. */}
      <HubBrowser locale={locale} />

      {/* Cuối hub: thẻ hành trình thang bậc — hub này là trạm Tế bào
          (xem `components/journey-card.tsx`). Khác với JourneysRail ở
          đầu trang (ba hành trình biên tập riêng của hub): thẻ này đi
          theo CHUỖI THANG BẬC dùng chung toàn site. */}
      <JourneyCard current="cell" />
    </div>
  );
}
