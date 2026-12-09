import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { getRelatedArticlesForModel } from "@/server/queries";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { assetUrl } from "@/lib/asset";
import { absoluteUrl } from "@/lib/utils";
import { CELL_TYPE_IDS, cellTypeById } from "@/lib/cell/cell-types";
import { MICRO_MODELS } from "@/lib/micro-world";
import { JsonLd } from "@/components/json-ld";
import { CellTypeViewer } from "@/components/micro-world/cell-type-viewer";
import { ContinueExploringRail } from "@/components/micro-world/continue-rail";
import { MarkVisited } from "@/components/micro-world/visited";
import { JourneyCard } from "@/components/journey-card";
import { DnaExperience } from "@/components/micro-world/dna/dna-experience";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";

export function generateStaticParams() {
  return CELL_TYPE_IDS.map((type) => ({ type }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; type: string }>;
}): Promise<Metadata> {
  const { locale, type } = await params;
  const cellType = cellTypeById(type);
  if (!cellType) return {};

  return buildMetadata({
    title: locale === "en" ? cellType.name.en : cellType.name.vi,
    description: locale === "en" ? cellType.tagline.en : cellType.tagline.vi,
    path: `/micro-world/${type}`,
    image: assetUrl(`explore/${type}.jpg`),
    locale: locale as Locale,
  });
}

export default async function CellTypePage({
  params,
}: {
  params: Promise<{ locale: string; type: string }>;
}) {
  const { locale, type } = await params;
  setRequestLocale(locale);

  const cellType = cellTypeById(type);
  if (!cellType) notFound();

  const tHub = await getTranslations("microWorld");
  const name = locale === "en" ? cellType.name.en : cellType.name.vi;
  const tagline = locale === "en" ? cellType.tagline.en : cellType.tagline.vi;

  // Góc mở đầu riêng của mô hình (nếu có) khai trong registry hub — cùng
  // nguồn với `cardAngle` của thẻ, để thẻ và trang chi tiết mở cùng một góc.
  const hubModel = MICRO_MODELS.find((m) => m.id === type);
  const detailAngle = hubModel?.detailAngle;

  // Bài "Đọc thêm" (kiểm toán M7): chỉ các mô hình có khai articleMatch
  // và có bài đã xuất bản đủ liên quan mới hiện khối này.
  const related = hubModel?.articleMatch
    ? await getRelatedArticlesForModel(hubModel.articleMatch)
    : [];

  return (
    <div className="container-page py-8">
      {/* Lượt xem tính cho công cụ Thế giới vi mô — các trang tế bào là một
          phần của hub đó, không phải công cụ riêng trong registry. */}
      <ToolViewTracker toolId="micro-world" />
      <JsonLd
        data={toolJsonLd({
          title: name,
          description: tagline,
          url: absoluteUrl(`/${locale}/micro-world/${type}`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            { name: tHub("title"), url: absoluteUrl(`/${locale}/micro-world`) },
            { name, url: absoluteUrl(`/${locale}/micro-world/${type}`) },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />
      <header className="mb-5">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          {locale === "en" ? cellType.name.en : cellType.name.vi}
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          {locale === "en" ? cellType.tagline.en : cellType.tagline.vi}
        </p>
      </header>

      <MarkVisited modelId={type} />
      {type === "dna" ? (
        <DnaExperience type={cellType} />
      ) : (
        <CellTypeViewer type={cellType} detailAngle={detailAngle} />
      )}

      <ContinueExploringRail
        modelId={type}
        locale={locale}
        heading={tHub("continueExploring")}
      />

      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-2xl font-bold tracking-tight">
            {tHub("furtherReading")}
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((a) => (
              <li key={a.slug}>
                <Link
                  href={`/articles/${a.slug}`}
                  className="group block h-full rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:bg-white/[0.06]"
                >
                  <span className="text-[11px] font-medium tracking-wide text-white/70 uppercase">
                    {locale === "en" ? a.categoryNameEn : a.categoryName}
                  </span>
                  <span className="mt-1.5 block font-medium text-white group-hover:underline">
                    {locale === "en" ? (a.titleEn ?? a.title) : a.title}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Cuối trang, SAU cả dải mô hình liên quan và khối Đọc thêm: thẻ
          hành trình thang bậc. Trang DNA là trạm DNA riêng; mọi trang
          mô hình còn lại thuộc trạm Tế bào (xem
          `components/journey-card.tsx`). */}
      <JourneyCard current={type === "dna" ? "dna" : "cell"} />
    </div>
  );
}
