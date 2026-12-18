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
import { Link } from "@/i18n/navigation";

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
        {/* Điểm bắt đầu cho người mới: một hành động chính (mô hình mở
            đầu) và một lối theo hành trình biệt hoá; thư viện tìm/lọc
            nằm ngay dưới cho người đã biết mình tìm gì. */}
        <div className="mt-4 flex flex-wrap gap-2.5">
          <Link
            href="/micro-world/animal-cell"
            className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {t("startWithCell")}
          </Link>
          <a
            href="#stem-journey"
            className="inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-semibold transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {t("followStemJourney")}
          </a>
        </div>
      </header>

      {/* Tìm/lọc + thẻ mở đầu + các nhóm (TOOL-15); dải hành trình
          là children phía server, ẩn khi đang lọc. */}
      <HubBrowser locale={locale}>
        <JourneysRail
          locale={locale}
          heading={t("journeysTitle")}
          articleTitles={journeyArticleTitles}
          toolLabels={journeyToolLabels}
        />
      </HubBrowser>

      {/* Cuối hub: thẻ hành trình thang bậc — hub này là trạm Tế bào
          (xem `components/journey-card.tsx`). Khác với JourneysRail ở
          đầu trang (ba hành trình biên tập riêng của hub): thẻ này đi
          theo CHUỖI THANG BẬC dùng chung toàn site. */}
      <JourneyCard current="cell" />
    </div>
  );
}
