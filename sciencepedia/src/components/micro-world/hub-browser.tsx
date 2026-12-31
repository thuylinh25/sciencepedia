"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Clock3, Search, Star, X } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { assetUrl } from "@/lib/asset";
import { cn } from "@/lib/utils";
import { foldText } from "@/lib/periodic-table/elements";
import {
  MICRO_CARD_POSTERS,
  MICRO_GROUPS,
  MICRO_MODELS,
  microModelsInGroup,
  type MicroGroup,
  type MicroGroupId,
  type MicroModel,
} from "@/lib/micro-world";
import { HubCard3D } from "@/components/micro-world/hub-card-3d";
import { CardImage } from "@/components/micro-world/card-image";
import { VisitedChip } from "@/components/micro-world/visited";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";

/**
 * Thư viện mô hình 3D của hub Thế giới vi mô (TOOL-15, tái cấu trúc
 * 2026-12-18): ô tìm theo tên/mô tả (gập dấu tiếng Việt) và chip lọc
 * theo nhóm dính dưới header khi cuộn thư viện (IA-13). Tìm/lọc CHỈ
 * tác động trong mục thư viện này — mục Hành trình khám phá phía trên
 * (server, ngoài component này) luôn hiện, không bị lọc che. Tế bào
 * động vật là thẻ đầu nhóm Bào quan với huy hiệu nổi bật, không còn
 * thẻ mở đầu đứng riêng (và không còn bản sao khi đang lọc).
 */

function ModelCard({
  model,
  locale,
  soonLabel,
  featuredLabel,
  schematicLabel,
}: {
  model: MicroModel;
  locale: string;
  soonLabel: string;
  /** Huy hiệu nổi bật — chỉ thẻ Tế bào động vật đầu thư viện. */
  featuredLabel?: string;
  /** Nhãn trung thực cho mô hình sơ đồ tự dựng (registry `geometry`). */
  schematicLabel: string;
}) {
  const name = locale === "en" ? model.nameEn : model.name;
  const scale = locale === "en" ? model.scaleEn : model.scale;
  const blurb = locale === "en" ? model.blurbEn : model.blurb;
  const live = model.status === "live" && model.href;

  const inner = (
    <>
      <div data-hub-card={model.id} className="relative aspect-[8/5] overflow-hidden bg-stage-deep">
        {model.image ? (
          <CardImage
            src={
              live
                ? assetUrl(`${MICRO_CARD_POSTERS}/${model.id}.webp`)
                : model.image
            }
            name={name}
            color={model.color}
          />
        ) : (
          <div
            className="grid h-full place-items-center"
            style={{
              background: `radial-gradient(circle at 50% 60%, ${model.color}33, #030817 70%)`,
            }}
          >
            <span
              className="px-4 text-center font-display text-2xl leading-tight font-bold break-words sm:text-4xl"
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
        {featuredLabel && (
          <span className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-1 text-meta font-semibold text-primary-foreground">
            <Star className="size-3" aria-hidden />
            {featuredLabel}
          </span>
        )}
        {/* Huy hiệu chỉ còn cho thẻ Sắp có — thẻ đã sống thì mô hình 3D
            tự nói lên điều đó (gỡ nhãn "Mở mô hình" theo ý Linh). */}
        {!live && (
          <span className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-meta font-semibold text-white backdrop-blur-glass">
            <Clock3 className="size-3" />
            {soonLabel}
          </span>
        )}
        <span className="absolute right-3 bottom-3 rounded-full bg-black/55 px-2.5 py-1 text-meta font-medium text-white backdrop-blur-glass">
          {scale}
        </span>
        {live && <VisitedChip modelId={model.id} />}
      </div>
      <div className="p-4 sm:p-5">
        {model.geometry === "schematic" && (
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {schematicLabel}
          </p>
        )}
        <h3 className="mt-0.5 font-display text-xl font-bold break-words sm:text-2xl">
          {name}
        </h3>
        <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
          {blurb}
        </p>
      </div>
    </>
  );

  const className = cn(
    "group overflow-hidden rounded-3xl border bg-card text-left shadow-raised",
    live &&
      "transition-shadow hover:shadow-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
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
  countLabel,
}: {
  group: MicroGroup;
  locale: string;
  countLabel: string;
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
        {range} · {countLabel}
      </span>
    </div>
  );
}

export function HubBrowser({ locale }: { locale: string }) {
  const t = useTranslations("microWorld");
  const [query, setQuery] = useState("");
  const [groupId, setGroupId] = useState<MicroGroupId | "all">("all");
  const filtering = query.trim() !== "" || groupId !== "all";

  const matches = useMemo(() => {
    if (!filtering) return null;
    const q = foldText(query.trim());
    const set = new Set<string>();
    for (const model of MICRO_MODELS) {
      if (groupId !== "all" && model.group !== groupId) continue;
      const group = MICRO_GROUPS.find((g) => g.id === model.group);
      if (
        q &&
        !foldText(model.name).includes(q) &&
        !foldText(model.nameEn).includes(q) &&
        !foldText(model.blurb).includes(q) &&
        !foldText(model.blurbEn).includes(q) &&
        !foldText(model.scale).includes(q) &&
        !foldText(model.scaleEn).includes(q) &&
        !(group && foldText(group.name).includes(q)) &&
        !(group && foldText(group.nameEn).includes(q))
      ) {
        continue;
      }
      set.add(model.id);
    }
    return set;
  }, [filtering, query, groupId]);

  const clear = () => {
    setQuery("");
    setGroupId("all");
  };

  return (
    <section
      id="library"
      aria-label={t("libraryTitle")}
      className="scroll-mt-24 lg:scroll-mt-28"
    >
      {/* Tìm + lọc nhóm: desktop dính dưới header khi cuộn thư viện
          (IA-13); mobile KHÔNG sticky (Linh 20:52 22/12/2026: filter
          cố định chiếm nửa màn hình, không scroll qua được) — chip
          nhóm một hàng cuộn ngang, nội dung cuộn bình thường. */}
      <div className="relative z-30 -mx-1 mb-8 bg-background/85 px-1 py-3 backdrop-blur-glass-md lg:sticky lg:top-20">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("searchPlaceholder")}
            className={cn("h-[44px] pl-9 lg:h-10", query && "pr-11")}
            type="search"
            aria-label={t("searchLabel")}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("clearSearch")}
              className="absolute top-1/2 right-0 grid min-h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>
        <div
          className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-visible lg:pb-0"
          role="group"
          aria-label={t("searchLabel")}
        >
          <Chip
            selected={groupId === "all"}
            onClick={() => setGroupId("all")}
            className="min-h-[44px] shrink-0 px-3.5 whitespace-nowrap"
          >
            {t("allGroups")} · {MICRO_MODELS.length}
          </Chip>
          {MICRO_GROUPS.map((group) => (
            <Chip
              key={group.id}
              selected={groupId === group.id}
              onClick={() =>
                setGroupId(groupId === group.id ? "all" : group.id)
              }
              className="min-h-[44px] shrink-0 px-3.5 whitespace-nowrap"
            >
              {locale === "en" ? group.nameEn : group.name} ·{" "}
              {microModelsInGroup(group).length}
            </Chip>
          ))}
        </div>
      </div>

      {filtering && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <p className="text-xs text-muted-foreground" role="status">
            {t("resultCount", { count: matches?.size ?? 0 })}
          </p>
          <button
            type="button"
            onClick={clear}
            className="inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-xs font-medium text-primary transition-colors hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <X className="size-3.5" aria-hidden />
            {t("clearFilters")}
          </button>
        </div>
      )}

      {MICRO_GROUPS.map((group) => {
        const models = microModelsInGroup(group).filter(
          (model) => !matches || matches.has(model.id),
        );
        if (filtering && models.length === 0) return null;
        return (
          <section
            key={group.id}
            id={`library-${group.id}`}
            className="mt-10 scroll-mt-24 sm:mt-12 lg:scroll-mt-60"
          >
            <GroupHeader
              group={group}
              locale={locale}
              countLabel={t("resultCount", {
                count: models.length,
              })}
            />
            <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
              {models.map((model) => (
                <ModelCard
                  key={model.id}
                  model={model}
                  locale={locale}
                  soonLabel={t("comingSoon")}
                  featuredLabel={
                    model.id === "animal-cell" ? t("featuredModel") : undefined
                  }
                  schematicLabel={t("schematicModel")}
                />
              ))}
            </div>
          </section>
        );
      })}

      {filtering && (matches?.size ?? 0) === 0 && (
        <div className="py-10 text-center">
          <p className="text-sm text-muted-foreground">
            {t("noResults", { query: query.trim() })}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={clear}
            className="mt-3 gap-1.5"
          >
            <X className="size-4" aria-hidden />
            {t("clearSearch")}
          </Button>
        </div>
      )}
    </section>
  );
}
