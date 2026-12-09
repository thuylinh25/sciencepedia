import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { toolImage } from "@/lib/models";
import { JourneyCard } from "@/components/journey-card";
import { Universe } from "@/components/universe/universe";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "universe" });

  return buildMetadata({
    title: t("title"),
    description: t("subtitle"),
    path: "/universe",
    image: toolImage("/universe"),
    locale: locale as Locale,
  });
}

export default async function UniversePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("universe");

  return (
    <div className="container-page py-8">
      <ToolViewTracker toolId="universe" />
      <JsonLd
        data={toolJsonLd({
          title: t("title"),
          description: t("subtitle"),
          url: absoluteUrl(`/${locale}/universe`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            { name: t("title"), url: absoluteUrl(`/${locale}/universe`) },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />

      <header className="mb-5">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          {t("title")}
        </h1>
        {/* Hướng dẫn theo loại con trỏ (quét mobile 2026-12-08, L10): bản
            chuột nói "cuộn để phóng to" — trên điện thoại thao tác là chụm
            hai ngón; bản cảm ứng hiện đúng ở thiết bị pointer: coarse. */}
        <p className="mt-2 text-muted-foreground [@media(pointer:coarse)]:hidden">
          {t("subtitle")}
        </p>
        <p className="mt-2 hidden text-muted-foreground [@media(pointer:coarse)]:block">
          {t("subtitleTouch")}
        </p>
      </header>

      <Universe />

      {/* KHÔNG có bậc thang dùng chung ở đây.

          Trang này đã tự có một bậc thang riêng — từ Ngân Hà ra tới chân trời
          vũ trụ, xem `UNIVERSE_SCALES` — và nó là phần nội dung chính của
          trang chứ không phải khối điều hướng cuối bài. Thêm bậc thang bảy nấc
          dùng chung vào đây là in hai thang bậc chồng nhau trên cùng một trang,
          mỗi thang một cách chia. */}

      {/* Thẻ hành trình dưới đây KHÔNG phải bậc thang đó: nó là điều
          hướng chuỗi thang bậc (trạm trước/sau + vị trí) dùng chung mọi
          trang chuỗi — trang này là trạm cuối (Vũ trụ) nên chỉ có thẻ
          "trạm trước" về Ngân Hà. */}
      <JourneyCard current="universe" />
    </div>
  );
}
