import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { assetUrl } from "@/lib/asset";
import { absoluteUrl } from "@/lib/utils";
import { CELL_TYPE_IDS, cellTypeById } from "@/lib/cell/cell-types";
import { MICRO_MODELS, microModelStation } from "@/lib/micro-world";
import { JsonLd } from "@/components/json-ld";
import { CellTypeViewer } from "@/components/micro-world/cell-type-viewer";
import { ContinueExploringRail } from "@/components/micro-world/continue-rail";
import { MarkVisited } from "@/components/micro-world/visited";
import { JourneyCard } from "@/components/journey-card";
import { DnaExperience } from "@/components/micro-world/dna/dna-experience";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";
import { FurtherReading } from "@/components/article/further-reading";
import { NeuronSynapse } from "@/components/micro-world/neuron-synapse";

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
  // Tính cách chuyển động (Brown/thở/tĩnh) cũng khai trong registry
  // hub — trang chỉ chuyển tiếp, viewer ghép với accent của mô hình.
  const motion = hubModel?.motion;


  return (
    <div>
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
      {/* Sân khấu tràn viền đầu trang (mẫu Hệ Mặt Trời): tên mô hình
          nằm trong chip tiêu đề của sân khấu, H1 thật sr-only; tagline
          và nội dung đọc nằm dưới sân khấu trong container. */}
      <h1 className="sr-only">{name}</h1>
      <MarkVisited modelId={type} />
      {type === "dna" ? (
        <DnaExperience type={cellType} />
      ) : (
        <CellTypeViewer type={cellType} detailAngle={detailAngle} motion={motion} />
      )}

      <div className="container-page py-8">
        <p className="max-w-2xl text-lg text-muted-foreground">{tagline}</p>

        {type === "neuron" ? <NeuronSynapse /> : null}

      <ContinueExploringRail
        modelId={type}
        locale={locale}
        heading={tHub("continueExploring")}
      />

      <FurtherReading spec={hubModel?.articleMatch} locale={locale} />

      {/* Cuối trang, SAU cả dải mô hình liên quan và khối Đọc thêm: thẻ
          hành trình thang bậc. Trạm theo nhóm mô hình: phân tử (nm)
          thuộc trạm DNA, còn lại trạm Tế bào — xem
          `microModelStation` trong lib/micro-world.ts. */}
        <JourneyCard current={microModelStation(type)} />
      </div>
    </div>
  );
}
