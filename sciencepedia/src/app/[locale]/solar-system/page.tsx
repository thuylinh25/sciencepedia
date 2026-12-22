import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { toolImage } from "@/lib/tools-index";
import { JourneyCard } from "@/components/journey-card";
import { ScaleLadder } from "@/components/models/scale-ladder";
import { tryGetPlanetPositions } from "@/lib/horizons";
import { SolarSystem } from "@/components/solar/solar-system";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";

/**
 * Vị trí hành tinh lấy từ JPL Horizons được cache 6 giờ, nên trang cũng phải
 * được dựng lại theo nhịp đó — nếu không, bản tĩnh sinh lúc build sẽ giữ mãi
 * cấu hình của ngày build.
 */
export const revalidate = 21600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "solar" });

  return buildMetadata({
    title: t("title"),
    description: t("subtitle"),
    path: "/solar-system",
    image: toolImage("/solar-system"),
    locale: locale as Locale,
  });
}

export default async function SolarSystemPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("solar");
  // Hỏng thì trả null và cảnh dùng góc tượng trưng — trang không được vỡ vì API ngoài
  const positions = await tryGetPlanetPositions();

  return (
    <>
      <ToolViewTracker toolId="solar-system" />
      <JsonLd
        data={toolJsonLd({
          title: t("title"),
          description: t("subtitle"),
          url: absoluteUrl(`/${locale}/solar-system`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            {
              name: locale === "en" ? "Tools" : "Công cụ",
              url: absoluteUrl(`/${locale}/tools`),
            },
            { name: t("title"), url: absoluteUrl(`/${locale}/solar-system`) },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />

      {/* Sân khấu tràn viền sát mép dưới header (mockup Linh duyệt
          2026-12-14, cùng mẫu night-sky): H1 rút thành sr-only cho
          SEO/trình đọc màn hình, tiêu đề nhìn thấy là chip kính góc
          trên-trái của sân khấu trong `SolarSystem`, kèm dòng hướng
          dẫn theo loại con trỏ ở đó. Thang tỉ lệ + thẻ hành trình ở
          lại luồng cuộn trong container phía dưới. */}
      <h1 className="sr-only">{t("title")}</h1>

      <SolarSystem positions={positions} />

      <div className="container-page pb-8">
        <ScaleLadder current="solar-system" />

        {/* Sau bậc thang mô hình vũ trụ ở trên (thang RIÊNG của các mô
            hình không gian): thẻ hành trình thang bậc dùng chung — trang
            này là trạm Hệ Mặt Trời (xem `components/journey-card.tsx`). */}
        <JourneyCard current="solar" />
      </div>
    </>
  );
}
