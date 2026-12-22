import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { toolImage } from "@/lib/tools-index";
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
    <>
      <ToolViewTracker toolId="milky-way" />
      <JsonLd
        data={toolJsonLd({
          title: t("title"),
          description: t("subtitle"),
          url: absoluteUrl(`/${locale}/milky-way`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            {
              name: locale === "en" ? "Tools" : "Công cụ",
              url: absoluteUrl(`/${locale}/tools`),
            },
            { name: t("title"), url: absoluteUrl(`/${locale}/milky-way`) },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />

      {/* Sân khấu tràn viền sát mép dưới header (Linh duyệt
          2026-12-14, mẫu Hệ Mặt Trời): H1 rút thành sr-only cho
          SEO/trình đọc màn hình, tiêu đề nhìn thấy là chip kính góc
          trên-trái của sân khấu trong `MilkyWay`, kèm dòng hướng dẫn
          theo loại con trỏ ở đó. Thang tỉ lệ + thẻ hành trình ở lại
          luồng cuộn trong container phía dưới. */}
      <h1 className="sr-only">{t("title")}</h1>

      <MilkyWay />

      <div className="container-page pb-8">
        <ScaleLadder current="milky-way" />

        {/* Sau bậc thang mô hình vũ trụ ở trên (thang RIÊNG của các mô
          hình không gian): thẻ hành trình thang bậc dùng chung — trang
          này là trạm Ngân Hà (xem `components/journey-card.tsx`). */}
        <JourneyCard current="milkyway" />
      </div>
    </>
  );
}
