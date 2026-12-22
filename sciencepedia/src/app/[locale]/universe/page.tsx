import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { toolImage } from "@/lib/tools-index";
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
    <>
      <ToolViewTracker toolId="universe" />
      <JsonLd
        data={toolJsonLd({
          title: t("title"),
          description: t("subtitle"),
          url: absoluteUrl(`/${locale}/universe`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            {
              name: locale === "en" ? "Tools" : "Công cụ",
              url: absoluteUrl(`/${locale}/tools`),
            },
            { name: t("title"), url: absoluteUrl(`/${locale}/universe`) },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />

      {/* Sân khấu tràn viền sát mép dưới header (Linh duyệt
          2026-12-14, mẫu Hệ Mặt Trời): H1 rút thành sr-only cho
          SEO/trình đọc màn hình, tiêu đề nhìn thấy là chip kính góc
          trên-trái của sân khấu trong `Universe`, kèm dòng hướng dẫn
          theo loại con trỏ và nhãn "Dữ liệu giả lập" ở đó. Thẻ hành
          trình ở lại luồng cuộn trong container phía dưới. */}
      <h1 className="sr-only">{t("title")}</h1>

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
      <div className="container-page pb-8">
        <JourneyCard current="universe" />
      </div>
    </>
  );
}
