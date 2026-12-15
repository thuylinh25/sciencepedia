import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { toolImage } from "@/lib/tools-index";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { ElectronConfiguration } from "@/components/electron-configuration/electron-configuration";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";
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
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ z?: string; view?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("electronConfig");

  // ?z= để hộp chi tiết nguyên tố ở Bảng tuần hoàn dẫn thẳng tới đúng
  // nguyên tố; không có hoặc ngoài thang thì mở ở sắt như mockup đã duyệt.
  // ?view=boxes mở thẳng sơ đồ ô orbital; mặc định là mô hình nguyên tử.
  const { z, view } = await searchParams;
  const parsed = Number(z);
  const initialZ =
    Number.isInteger(parsed) && parsed >= 1 && parsed <= 118 ? parsed : 26;
  const initialView = view === "boxes" ? "boxes" : "atom";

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
              name: t("title"),
              url: absoluteUrl(`/${locale}/electron-configuration`),
            },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />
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
