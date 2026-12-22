import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { toolImage } from "@/lib/tools-index";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { ElectronConfiguration } from "@/components/electron-configuration/electron-configuration";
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
  const t = await getTranslations({ locale, namespace: "electronConfig" });

  return buildMetadata({
    title: t("title"),
    description: t("metaDescription"),
    path: "/electron-configuration",
    image: toolImage("/electron-configuration"),
    locale: locale as Locale,
  });
}

export default async function ElectronConfigurationPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("electronConfig");

  // ?z=/?view= do client tự đọc sau mount (electron-configuration.tsx):
  // đọc searchParams ở đây ép trang dynamic, mất edge cache. Mặc định
  // sắt + mô hình nguyên tử như mockup đã duyệt.
  const initialZ = 26;
  const initialView = "atom" as const;

  return (
    <div className="container-page py-8">
      <ToolViewTracker toolId="electron-configuration" />
      <JsonLd
        data={toolJsonLd({
          title: t("title"),
          description: t("metaDescription"),
          url: absoluteUrl(`/${locale}/electron-configuration`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            {
              name: locale === "en" ? "Tools" : "Công cụ",
              url: absoluteUrl(`/${locale}/tools`),
            },
            {
              name: t("title"),
              url: absoluteUrl(`/${locale}/electron-configuration`),
            },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />
      <ToolBreadcrumb href="/electron-configuration" className="mb-4" />

      <header className="mb-6">
        <p className="text-xs font-bold tracking-[0.14em] text-amber-600 uppercase dark:text-amber-300">
          {t("kicker")}
        </p>
        <h1 className="font-display mt-1.5 text-4xl font-bold tracking-tight sm:text-5xl">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">{t("subtitle")}</p>
      </header>

      <ElectronConfiguration initialZ={initialZ} initialView={initialView} />

      {/* Đọc thêm (P2-4): cùng điều kiện khớp với chiều bài → công cụ;
          không bài khớp thì khối tự ẩn. */}
      <FurtherReading spec={TOOL_ARTICLE_MATCH["/electron-configuration"]} locale={locale} />
    </div>
  );
}
