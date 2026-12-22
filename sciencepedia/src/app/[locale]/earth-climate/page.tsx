import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { toolImage } from "@/lib/tools-index";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { ClimateExperience } from "@/components/climate/climate-experience";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";
import { ToolBreadcrumb } from "@/components/tools/tool-breadcrumb";
import { FurtherReading } from "@/components/article/further-reading";
import { TOOL_ARTICLE_MATCH } from "@/lib/related-tools";

/** Khối Đọc thêm lấy bài từ DB (P2-4) — dựng lại theo nhịp giờ như animal-cell,
 *  để bài mới khớp chủ đề tự hiện mà không cần deploy lại. */
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "earthClimate" });

  return buildMetadata({
    title: t("title"),
    description: t("metaDescription"),
    path: "/earth-climate",
    image: toolImage("/earth-climate"),
    locale: locale as Locale,
  });
}

export default async function EarthClimatePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("earthClimate");

  return (
    <div className="container-page py-6 lg:py-8">
      <ToolViewTracker toolId="earth-climate" />
      <JsonLd
        data={toolJsonLd({
          title: t("title"),
          description: t("metaDescription"),
          url: absoluteUrl(`/${locale}/earth-climate`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            {
              name: locale === "en" ? "Tools" : "Công cụ",
              url: absoluteUrl(`/${locale}/tools`),
            },
            { name: t("title"), url: absoluteUrl(`/${locale}/earth-climate`) },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />
      <ToolBreadcrumb href="/earth-climate" className="mb-4" />

      <ClimateExperience />

      {/* Đọc thêm (P2-4): cùng điều kiện khớp với chiều bài → công cụ;
          không bài khớp thì khối tự ẩn. */}
      <FurtherReading spec={TOOL_ARTICLE_MATCH["/earth-climate"]} locale={locale} />
    </div>
  );
}
