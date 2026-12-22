import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import { toolImage } from "@/lib/tools-index";
import { absoluteUrl } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { JsonLd } from "@/components/json-ld";
import { NightSky } from "@/components/night-sky/night-sky";
import { StageFrame } from "@/components/immersive/stage-frame";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";
import { ToolBreadcrumb } from "@/components/tools/tool-breadcrumb";

/**
 * Mô phỏng bầu trời — `/vi/night-sky` và `/en/night-sky`.
 *
 * ## Khác gì trang Bản đồ bầu trời (`/space-map`)
 *
 * Hai trang cùng nói về bầu trời nhưng trả lời hai câu khác nhau.
 * `/space-map` là ảnh khảo sát thật để soi sâu vào một vùng trời;
 * trang này là planetarium theo NGƯỜI QUAN SÁT: đứng ở một nơi trên Trái
 * Đất, vào một thời điểm, ngẩng đầu lên thì thấy gì. Đừng gộp hai trang
 * làm một — tên gần nhau đã là đủ nhầm lẫn, nội dung phải tách bạch, và
 * cuối trang này có liên kết chéo nói rõ sự khác nhau đó.
 *
 * ## Vì sao route này tĩnh hoàn toàn
 *
 * Không truy vấn CSDL, không đọc `searchParams`: nơi quan sát và thời gian
 * là trạng thái của client component, engine VirtualSky tự host trong
 * `public/night-sky/` nên cả trang không phụ thuộc máy chủ ngoài nào.
 * Khung canvas không chứa chữ, nên việc nó nạp ở client không mất SEO —
 * tiêu đề, mô tả và khối giải thích đều có trong HTML đầu tiên, cùng
 * JSON-LD `WebApplication`.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nightSky" });

  return buildMetadata({
    title: t("title"),
    description: t("subtitle"),
    path: "/night-sky",
    image: toolImage("/night-sky"),
    locale: locale as Locale,
  });
}

export default async function NightSkyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("nightSky");

  return (
    <div>
      <ToolViewTracker toolId="night-sky" />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: t("title"),
          description: t("subtitle"),
          url: absoluteUrl(`/${locale}/night-sky`),
          applicationCategory: "EducationalApplication",
          operatingSystem: "Any",
          inLanguage: locale,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        }}
      />

      {/* H1 chỉ còn cho cấu trúc tài liệu/SEO: sân khấu full-size mở
          ngay dưới header dính theo mockup Linh duyệt 2026-12-07 —
          cùng mẫu khung viewer của Human Atlas (chiều cao = màn hình
          trừ header h-16 / lg:h-20). Tagline giữ phần cảm xúc của tên
          cũ "Bầu trời đêm nay" mà không hứa sai phạm vi (công cụ xem
          được mọi nơi, mọi lúc) và sống tiếp ở khối giới thiệu bên
          dưới; câu mô tả dài (subtitle) vẫn ở metadata và thẻ thư viện mô hình.
          Chiều cao sân khấu dùng công thức họ tràn viền (StageFrame,
          P2-7): trừ thêm thanh tab di động + vùng an toàn dưới lg. */}
      <h1 className="sr-only">{t("title")}</h1>

      <StageFrame
        as="section"
        aria-label={t("title")}
        className="scroll-mt-[64px] lg:scroll-mt-20"
      >
        <NightSky />
        {/* Breadcrumb quay lại: trang này không có chip tiêu đề nên
            viên kính nổi góc trên-trái, không che tâm mô hình. */}
        <ToolBreadcrumb
          href="/night-sky"
          variant="overlay"
          className="absolute top-3 left-3 z-20 sm:top-4 sm:left-4"
        />
      </StageFrame>

      <div className="container-page py-10">
        <section>
          <h2 className="font-display text-2xl font-bold tracking-tight">
            {t("aboutTitle")}
          </h2>
          <p className="mt-2 text-lg text-muted-foreground">{t("tagline")}</p>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            {t("aboutBody")}
          </p>
          <p className="mt-3 text-sm">
            <Link
              href="/space-map"
              className="font-medium text-primary-strong underline-offset-4 hover:underline"
            >
              {t("spaceMapCta")}
            </Link>
          </p>
        </section>

        <p className="mt-10 text-xs leading-relaxed text-muted-foreground">
          {t("credit")}
        </p>
      </div>
    </div>
  );
}
