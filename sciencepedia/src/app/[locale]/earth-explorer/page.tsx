import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { toolImage } from "@/lib/tools-index";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { EarthExplorer } from "@/components/earth-explorer/earth-explorer";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";
import { ToolBreadcrumb } from "@/components/tools/tool-breadcrumb";
import { FurtherReading } from "@/components/article/further-reading";
import { TOOL_ARTICLE_MATCH } from "@/lib/related-tools";

/** Trang tĩnh; chỉ khối Đọc thêm lấy bài từ CSDL nên mỗi ngày dựng lại một
 *  lần là đủ. Mỗi lượt dựng trên Worker tốn CPU, đừng hạ nhịp này vô cớ. */
export const revalidate = 86400;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "earthExplorer" });

  return buildMetadata({
    title: t("title"),
    description: t("metaDescription"),
    path: "/earth-explorer",
    image: toolImage("/earth-explorer"),
    locale: locale as Locale,
  });
}

export default async function EarthExplorerPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("earthExplorer");

  return (
    <>
      <ToolViewTracker toolId="earth-explorer" />
      <JsonLd
        data={toolJsonLd({
          title: t("title"),
          description: t("metaDescription"),
          url: absoluteUrl(`/${locale}/earth-explorer`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            {
              name: locale === "en" ? "Tools" : "Công cụ",
              url: absoluteUrl(`/${locale}/tools`),
            },
            { name: t("title"), url: absoluteUrl(`/${locale}/earth-explorer`) },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />

      <EarthExplorer />

      <div className="container-page py-8 lg:py-12">
        <ToolBreadcrumb href="/earth-explorer" className="mb-6" />
        <section className="max-w-prose space-y-4 leading-relaxed">
          <h2 className="font-display text-2xl font-bold">{t("about.title")}</h2>
          <p>{t("about.body1")}</p>
          <p>{t("about.body2")}</p>
          <p>{t("about.body3")}</p>
        </section>
        <FurtherReading spec={TOOL_ARTICLE_MATCH["/earth-explorer"]} locale={locale} />
      </div>
    </>
  );
}
