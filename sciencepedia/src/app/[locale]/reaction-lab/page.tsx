import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { toolImage } from "@/lib/tools-index";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";
import { ToolBreadcrumb } from "@/components/tools/tool-breadcrumb";
import { FurtherReading } from "@/components/article/further-reading";
import { TOOL_ARTICLE_MATCH } from "@/lib/related-tools";
import { ReactionLab } from "@/components/reaction-lab/reaction-lab";

/** Khối Đọc thêm lấy bài từ DB (P2-4) — dựng lại theo nhịp giờ như animal-cell,
 *  để bài mới khớp chủ đề tự hiện mà không cần deploy lại. */
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "reactionLab" });

  return buildMetadata({
    title: t("title"),
    description: t("metaDescription"),
    path: "/reaction-lab",
    image: toolImage("/reaction-lab"),
    locale: locale as Locale,
  });
}

export default async function ReactionLabPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("reactionLab");

  return (
    <div className="container-page py-8">
      <ToolViewTracker toolId="reaction-lab" />
      <JsonLd
        data={toolJsonLd({
          title: t("title"),
          description: t("metaDescription"),
          url: absoluteUrl(`/${locale}/reaction-lab`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            {
              name: locale === "en" ? "Tools" : "Công cụ",
              url: absoluteUrl(`/${locale}/tools`),
            },
            { name: t("title"), url: absoluteUrl(`/${locale}/reaction-lab`) },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />
      <ToolBreadcrumb href="/reaction-lab" className="mb-4" />

      <header className="mb-8">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">{t("subtitle")}</p>
      </header>

      <ReactionLab />

      {/* Đọc thêm (P2-4): cùng điều kiện khớp với chiều bài → công cụ;
          không bài khớp thì khối tự ẩn. */}
      <FurtherReading spec={TOOL_ARTICLE_MATCH["/reaction-lab"]} locale={locale} />
    </div>
  );
}
