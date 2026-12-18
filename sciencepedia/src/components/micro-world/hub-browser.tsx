"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Clock3, Search, X } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { foldText } from "@/lib/periodic-table/elements";
import {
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
 * Hub Thế giới vi mô phía client (TOOL-15): 32 thẻ mô hình trước đây
 * chỉ có nhóm + hành trình — tìm một mô hình cụ thể phải cuộn qua tối
 * đa 32 thẻ. Nay có ô tìm theo tên/mô tả (gập dấu tiếng Việt) và chip
 * lọc theo nhóm dính dưới header khi cuộn (IA-13). Khi đang lọc,
 * thẻ mở đầu + dải hành trình nhường chỗ cho kết quả; xoá lọc thì
 * bố cục cũ trở lại nguyên vẹn.
 */

function ModelCard({
  model,
  locale,
  soonLabel,
  groupName,
}: {
  model: MicroModel;
  locale: string;
  soonLabel: string;
  /** Tên nhóm chủ đề — giúp nhận diện thẻ khi cuộn dài qua thư viện. */
  groupName?: string;
}) {
  const name = locale === "en" ? model.nameEn : model.name;
  const scale = locale === "en" ? model.scaleEn : model.scale;
  const blurb = locale === "en" ? model.blurbEn : model.blurb;
  const live = model.status === "live" && model.href;

  const inner = (
    <>
      <div className="relative aspect-[8/5] overflow-hidden bg-stage-deep">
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
        {groupName && (
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {groupName}
          </p>
        )}
        <h2 className="mt-0.5 font-display text-xl font-bold sm:text-2xl">
          {name}
        </h2>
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

export function HubBrowser({
  locale,
  children,
}: {
  locale: string;
  /** Dải hành trình (server) — hiện khi không lọc, ẩn khi đang tìm. */
  children?: ReactNode;
}) {
  const t = useTranslations("microWorld");
  const [query, setQuery] = useState("");
  const [groupId, setGroupId] = useState<MicroGroupId | "all">("all");
  const filtering = query.trim() !== "" || groupId !== "all";

  const lead = MICRO_MODELS.find((m) => m.id === "animal-cell");

  const matches = useMemo(() => {
    if (!filtering) return null;
    const q = foldText(query.trim());
    const set = new Set<string>();
    for (const model of MICRO_MODELS) {
      if (groupId !== "all" && model.group !== groupId) continue;
      if (
        q &&
        !foldText(model.name).includes(q) &&
        !foldText(model.nameEn).includes(q) &&
        !foldText(model.blurb).includes(q) &&
        !foldText(model.blurbEn).includes(q)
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
    <>
      {/* Tìm + lọc nhóm, dính dưới header khi cuộn (IA-13): hub dài
          32 thẻ, thanh lọc phải theo được người đọc xuống cuối. */}
      <div className="sticky top-16 z-30 -mx-1 mb-8 bg-background/85 px-1 py-3 backdrop-blur-glass-md lg:top-20">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("searchPlaceholder")}
            className="h-11 pl-9 lg:h-10"
            type="search"
            aria-label={t("searchLabel")}
          />
        </div>
        <div
          className="mt-2.5 flex flex-wrap gap-1.5"
          role="group"
          aria-label={t("searchLabel")}
        >
          <Chip
            selected={groupId === "all"}
            onClick={() => setGroupId("all")}
            className="min-h-11 px-3.5"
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
              className="min-h-11 px-3.5"
            >
              {locale === "en" ? group.nameEn : group.name} ·{" "}
              {microModelsInGroup(group).length}
            </Chip>
          ))}
        </div>
      </div>

      {!filtering && lead && (
        <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
          <ModelCard model={lead} locale={locale} soonLabel={t("comingSoon")} />
        </div>
      )}

      {!filtering && children}

      {filtering && (
        <p className="mb-2 text-xs text-muted-foreground" role="status">
          {t("resultCount", { count: matches?.size ?? 0 })}
        </p>
      )}

      {filtering && lead && matches?.has(lead.id) && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
          <ModelCard model={lead} locale={locale} soonLabel={t("comingSoon")} />
        </div>
      )}

      {!filtering && (
        <div className="mt-14">
          <h2 className="font-display text-[1.625rem] leading-[1.15] font-bold tracking-tight sm:text-3xl">
            {t("libraryTitle")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {t("libraryIntro", { count: MICRO_MODELS.length })}
          </p>
        </div>
      )}

      {MICRO_GROUPS.map((group) => {
        const models = microModelsInGroup(group).filter(
          (model) => !matches || matches.has(model.id),
        );
        if (filtering && models.length === 0) return null;
        return (
          <section key={group.id} className="mt-10 sm:mt-12">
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
                  groupName={locale === "en" ? group.nameEn : group.name}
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
    </>
  );
}
