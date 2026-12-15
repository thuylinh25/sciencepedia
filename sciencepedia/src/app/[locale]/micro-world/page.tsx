import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Clock3 } from "lucide-react";

import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { toolImage } from "@/lib/tools-index";
import {
  MICRO_GROUPS,
  MICRO_MODELS,
  microModelsInGroup,
  type MicroGroup,
  type MicroModel,
} from "@/lib/micro-world";
import { JourneyCard } from "@/components/journey-card";
import { HubCard3D } from "@/components/micro-world/hub-card-3d";
import { CardImage } from "@/components/micro-world/card-image";
import { JourneysRail } from "@/components/micro-world/journeys-rail";
import {
  ExploredCounter,
  VisitedChip,
} from "@/components/micro-world/visited";
import { JOURNEYS } from "@/lib/journeys";
import { SITE_TOOLS } from "@/lib/site-tools";
import { getPublishedArticleTitles } from "@/server/queries";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";
import { cn } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "microWorld" });

  return buildMetadata({
    title: t("title"),
    description: t("metaDescription"),
    path: "/micro-world",
    image: toolImage("/micro-world"),
    locale: locale as Locale,
  });
}

function ModelCard({
  model,
  locale,
  soonLabel,
}: {
  model: MicroModel;
  locale: string;
  soonLabel: string;
}) {
  const name = locale === "en" ? model.nameEn : model.name;
  const scale = locale === "en" ? model.scaleEn : model.scale;
  const blurb = locale === "en" ? model.blurbEn : model.blurb;
  const live = model.status === "live" && model.href;

  const inner = (
    <>
      <div className="relative aspect-[8/5] overflow-hidden bg-[#030817]">
        {model.image ? (
          <CardImage src={model.image} name={name} color={model.color} live={!!live} />
        ) : (
          <div
            className="grid h-full place-items-center"
            style={{
              background: `radial-gradient(circle at 50% 60%, ${model.color}33, #030817 70%)`,
            }}
          >
            <span
              className="font-display text-5xl font-bold"
              style={{ color: model.color }}
            >
              {name}
            </span>
          </div>
        )}
        {/* Lớp 3D sống phủ lên ảnh tĩnh: tự xoay + kéo chuột để xoay,
            chỉ dựng cho thẻ đã có trang thật (mô hình theo khoá
            models/<id>.glb — quy ước chung của mọi mô hình trong hub). */}
        {live && <HubCard3D modelId={model.id} initialRotationY={model.cardAngle} />}
        {/* Huy hiệu chỉ còn cho thẻ Sắp có — thẻ đã sống thì mô hình 3D
            tự nói lên điều đó (gỡ nhãn "Mở mô hình" theo ý Linh). */}
        {!live && (
          <span className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
            <Clock3 className="size-3" />
            {soonLabel}
          </span>
        )}
        <span className="absolute right-3 bottom-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
          {scale}
        </span>
        {live && <VisitedChip modelId={model.id} />}
      </div>
      <div className="p-5">
        <h2 className="font-display text-2xl font-bold">{name}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {blurb}
        </p>
      </div>
    </>
  );

  const className = cn(
    "group overflow-hidden rounded-3xl border bg-card text-left shadow-sm",
    live && "transition-shadow hover:shadow-lg",
    !live && "opacity-90",
  );

  // Mô hình chưa có trang thì thẻ đứng yên — không bọc liên kết chết.
  return live ? (
    <Link href={model.href!} className={className}>
      {inner}
    </Link>
  ) : (
    <div className={className} aria-disabled="true">
      {inner}
    </div>
  );
}

function GroupHeader({
  group,
  locale,
}: {
  group: MicroGroup;
  locale: string;
}) {
  const name = locale === "en" ? group.nameEn : group.name;
  const description =
    locale === "en" ? group.descriptionEn : group.description;
  const range = locale === "en" ? group.rangeEn : group.range;

  return (
    <div className="mb-6 flex flex-col items-start gap-3 border-b pb-4 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div className="flex items-stretch gap-3.5">
        <span className="w-1 flex-none rounded-full bg-primary" aria-hidden />
        <div>
          <h2 className="font-display text-[1.625rem] leading-[1.15] font-bold tracking-tight sm:text-3xl">
            {name}
          </h2>
          <p className="mt-1 text-sm leading-normal text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      <span className="flex-none rounded-full border px-3 py-[0.3rem] text-xs font-medium whitespace-nowrap text-muted-foreground">
        {range}
      </span>
    </div>
  );
}

export default async function MicroWorldPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("microWorld");
  const tNav = await getTranslations("nav");
  const soonLabel = t("comingSoon");
  // Thẻ mở đầu đứng một mình, không header nhóm; phần còn lại theo 4
  // nhóm chủ đề của MICRO_GROUPS (thành viên + thứ tự do nhóm chốt).
  const lead = MICRO_MODELS.find((m) => m.id === "animal-cell");
  const liveCount = MICRO_MODELS.filter(
    (m) => m.status === "live" && m.href,
  ).length;

  // Hành trình khám phá (H5): bước bài viết chỉ hiện khi bài ĐÃ XUẤT
  // BẢN — lọc slug ứng viên qua DB ở đây, như trang Tế bào động vật.
  const journeyArticleSlugs = [
    ...new Set(
      JOURNEYS.flatMap((j) =>
        j.steps
          .filter((s) => s.kind === "article")
          .map((s) => (s.kind === "article" ? s.slug : "")),
      ).filter(Boolean),
    ),
  ];
  const journeyArticleRows = await getPublishedArticleTitles(
    journeyArticleSlugs,
  );
  const journeyArticleTitles = new Map(
    journeyArticleRows.map((row) => [
      row.slug,
      locale === "en" ? (row.titleEn ?? row.title) : row.title,
    ]),
  );
  const journeyToolLabels = new Map(
    SITE_TOOLS.map((tool) => [tool.href as string, tNav(tool.navKey)]),
  );

  return (
    <div className="container-page py-8">
      <ToolViewTracker toolId="micro-world" />
      <JsonLd
        data={toolJsonLd({
          title: t("title"),
          description: t("metaDescription"),
          url: absoluteUrl(`/${locale}/micro-world`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            { name: t("title"), url: absoluteUrl(`/${locale}/micro-world`) },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />

      <header className="mb-8">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">{t("subtitle")}</p>
        <ExploredCounter total={liveCount} />
      </header>

      {lead && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <ModelCard model={lead} locale={locale} soonLabel={soonLabel} />
        </div>
      )}

      <JourneysRail
        locale={locale}
        heading={t("journeysTitle")}
        articleTitles={journeyArticleTitles}
        toolLabels={journeyToolLabels}
      />

      {MICRO_GROUPS.map((group) => (
        <section key={group.id} className="mt-14">
          <GroupHeader group={group} locale={locale} />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {microModelsInGroup(group).map((model) => (
              <ModelCard
                key={model.id}
                model={model}
                locale={locale}
                soonLabel={soonLabel}
              />
            ))}
          </div>
        </section>
      ))}

      {/* Cuối hub: thẻ hành trình thang bậc — hub này là trạm Tế bào
          (xem `components/journey-card.tsx`). Khác với JourneysRail ở
          đầu trang (ba hành trình biên tập riêng của hub): thẻ này đi
          theo CHUỖI THANG BẬC dùng chung toàn site. */}
      <JourneyCard current="cell" />
    </div>
  );
}
