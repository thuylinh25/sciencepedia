import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { toolImage } from "@/lib/tools-index";
import { MICRO_MODELS } from "@/lib/micro-world";
import { JourneyCard } from "@/components/journey-card";
import { HubBrowser } from "@/components/micro-world/hub-browser";
import { ExploredCounter } from "@/components/micro-world/visited";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";
import { ToolBreadcrumb } from "@/components/tools/tool-breadcrumb";
import { ArrowDown, Boxes } from "lucide-react";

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
  const liveCount = MICRO_MODELS.filter(
    (m) => m.status === "live" && m.href,
  ).length;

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
            {
              name: locale === "en" ? "Tools" : "Công cụ",
              url: absoluteUrl(`/${locale}/tools`),
            },
            { name: t("title"), url: absoluteUrl(`/${locale}/micro-world`) },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />

      <ToolBreadcrumb href="/micro-world" className="mb-4" />

      <header className="mb-6">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">{t("subtitle")}</p>
        <ExploredCounter total={liveCount} />
        {/* Lối vào thư viện mô hình phía dưới. Mục Hành trình khám phá
            bỏ hiển thị theo Linh 22/12/2026; chức năng/trang mô hình
            giữ nguyên. */}
        <nav
          aria-label={t("pathsLabel")}
          className="mt-5 grid grid-cols-1 gap-3"
        >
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

      {/* Thư viện mô hình 3D: tìm/lọc chỉ sống trong mục này. */}
      <HubBrowser locale={locale} />

      {/* Cuối hub: thẻ hành trình thang bậc — hub này là trạm Tế bào
          (xem `components/journey-card.tsx`), đi theo chuỗi thang bậc
          dùng chung toàn site. */}
      <JourneyCard current="cell" />
    </div>
  );
}
