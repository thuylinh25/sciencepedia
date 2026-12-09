import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { toolImage } from "@/lib/models";
import { JourneyCard } from "@/components/journey-card";
import { ScaleLadder } from "@/components/models/scale-ladder";
import { MilkyWay } from "@/components/galaxy/milky-way";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "galaxy" });

  return buildMetadata({
    title: t("title"),
    description: t("subtitle"),
    path: "/milky-way",
    image: toolImage("/milky-way"),
    locale: locale as Locale,
  });
}

export default async function MilkyWayPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("galaxy");

  return (
    <div className="container-page py-8">
      <ToolViewTracker toolId="milky-way" />
      <JsonLd
        data={toolJsonLd({
          title: t("title"),
          description: t("subtitle"),
          url: absoluteUrl(`/${locale}/milky-way`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            { name: t("title"), url: absoluteUrl(`/${locale}/milky-way`) },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />

      <header className="mb-5">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          {t("title")}
        </h1>
        {/* Hướng dẫn theo loại con trỏ (quét mobile 2026-12-08, L10): bản
            chuột nói "chuột phải / cuộn" — thứ không tồn tại trên điện
            thoại; bản cảm ứng hiện đúng ở thiết bị pointer: coarse. */}
        <p className="mt-2 text-muted-foreground [@media(pointer:coarse)]:hidden">
          {t("subtitle")}
        </p>
        <p className="mt-2 hidden text-muted-foreground [@media(pointer:coarse)]:block">
          {t("subtitleTouch")}
        </p>
      </header>

      <MilkyWay />

      <ScaleLadder current="milky-way" />

      {/* Sau bậc thang mô hình vũ trụ ở trên (thang RIÊNG của các mô
          hình không gian): thẻ hành trình thang bậc dùng chung — trang
          này là trạm Ngân Hà (xem `components/journey-card.tsx`). */}
      <JourneyCard current="milkyway" />
    </div>
  );
}
