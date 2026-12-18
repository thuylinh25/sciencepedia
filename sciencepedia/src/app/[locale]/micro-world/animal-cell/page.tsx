import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { toolImage } from "@/lib/tools-index";
import {
  ORGANELLES,
  ORGANELLE_ARTICLE_SLUGS,
  type OrganelleArticle,
} from "@/lib/cell/organelles";
import { getPublishedArticleTitles } from "@/server/queries";
import { AnimalCell } from "@/components/animal-cell/animal-cell";
import { JourneyCard } from "@/components/journey-card";
import { ContinueExploringRail } from "@/components/micro-world/continue-rail";
import { MarkVisited } from "@/components/micro-world/visited";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";
import { FurtherReading } from "@/components/article/further-reading";
import { microModelById } from "@/lib/micro-world";

/**
 * Danh sách bài liên quan lấy từ DB, nhưng cùng nhịp 24 giờ với các trang
 * mô hình Thế giới vi mô khác: truy vấn nền đã có data-cache/tag
 * `articles`, còn TTL ngắn hơn chỉ làm tăng lượt render lạnh trên
 * Cloudflare Workers Free mà không làm nội dung tươi hơn đáng kể.
 */
export const revalidate = 86400;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "cell" });

  return buildMetadata({
    title: t("title"),
    description: t("metaDescription"),
    path: "/micro-world/animal-cell",
    image: toolImage("/micro-world"),
    locale: locale as Locale,
  });
}

export default async function AnimalCellPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("cell");
  const tHub = await getTranslations("microWorld");

  // Chỉ bài ĐÃ XUẤT BẢN mới thành liên kết: slug ứng viên nằm trong dữ liệu
  // bào quan, lọc ở đây thì bài bị gỡ/đổi tên chỉ làm CTA biến mất.
  const rows = await getPublishedArticleTitles(ORGANELLE_ARTICLE_SLUGS);
  const published = new Map(rows.map((row) => [row.slug, row.title]));
  const articles: Record<string, OrganelleArticle[]> = {};
  for (const organelle of ORGANELLES) {
    const list = organelle.articles
      .filter((slug) => published.has(slug))
      .map((slug) => ({ slug, title: published.get(slug)! }));
    if (list.length > 0) articles[organelle.id] = list;
  }

  return (
    <div>
      {/* Lượt xem tính cho cả công cụ Thế giới vi mô — trang này là một
          phần của hub đó, không phải công cụ riêng trong registry. */}
      <ToolViewTracker toolId="micro-world" />
      <JsonLd
        data={toolJsonLd({
          title: t("title"),
          description: t("metaDescription"),
          url: absoluteUrl(`/${locale}/micro-world/animal-cell`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            { name: tHub("title"), url: absoluteUrl(`/${locale}/micro-world`) },
            { name: t("title"), url: absoluteUrl(`/${locale}/animal-cell`) },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />

      {/* Sân khấu tràn viền đầu trang (mẫu Hệ Mặt Trời): tên nằm trong
          chip tiêu đề của sân khấu, H1 thật sr-only, phần đọc ở dưới. */}
      <h1 className="sr-only">{t("title")}</h1>
      <MarkVisited modelId="animal-cell" />
      <AnimalCell articles={articles} />

      <div className="container-page py-8">
        <p className="max-w-2xl text-lg text-muted-foreground">
          {t("subtitle")}
        </p>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          {t("humanNote")}
        </p>

        <ContinueExploringRail
        modelId="animal-cell"
        locale={locale}
        heading={tHub("continueExploring")}
      />

      {/* Sau dải mô hình liên quan: thẻ hành trình thang bậc — trang
          này thuộc trạm Tế bào, và trạm SAU của nó là Cơ thể người:
          đúng cây cầu Tế bào → Atlas mà kiểm toán 2026-12-09 (§3) chỉ
          ra là còn thiếu ở các trang tế bào. */}
        <FurtherReading
          spec={microModelById("animal-cell")?.articleMatch}
          locale={locale}
        />

        <JourneyCard current="cell" />
      </div>
    </div>
  );
}
