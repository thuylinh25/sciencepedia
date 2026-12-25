import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { toolImage } from "@/lib/tools-index";
import { ZoomModes } from "@/components/zoom/zoom-modes";
import { DualZoomVideo } from "@/components/zoom/dual-zoom-video";
import { JourneyCard } from "@/components/journey-card";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "zoom" });

  return buildMetadata({
    title: t("title"),
    description: t("subtitle"),
    path: "/zoom",
    image: toolImage("/zoom"),
    locale: locale as Locale,
  });
}

export default async function ZoomPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("zoom");

  return (
    <>
      <ToolViewTracker toolId="zoom" />
      <JsonLd
        data={toolJsonLd({
          title: t("title"),
          description: t("subtitle"),
          url: absoluteUrl(`/${locale}/zoom`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            {
              name: locale === "en" ? "Tools" : "Công cụ",
              url: absoluteUrl(`/${locale}/tools`),
            },
            { name: t("title"), url: absoluteUrl(`/${locale}/zoom`) },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />

      {/* Sân khấu tràn viền (Linh duyệt 2026-12-14, mẫu Hệ Mặt Trời):
          tiêu đề + nút chuyển chế độ nằm trong ZoomModes — hành trình
          tràn viền sát mép, hai chiều giữ panel trong container dưới
          cùng hàng pill kính nổi. Route giữ tĩnh nên chế độ được đọc
          ở client thay vì searchParams ở server. */}
      <ZoomModes />

      <div className="container-page">
        <DualZoomVideo locale={locale as Locale} />
      </div>

      {/* Thẻ hành trình cuối trang như mọi trang thuộc chuỗi thang bậc.
          /zoom là trang của CẢ hành trình nên dùng bản toàn cảnh (không
          `current`): dải tám trạm + hai đầu mút, thay vì gán trang vào
          một trạm nó không thuộc về. */}
      <div className="container-page pb-10">
        <JourneyCard />
      </div>
    </>
  );
}
