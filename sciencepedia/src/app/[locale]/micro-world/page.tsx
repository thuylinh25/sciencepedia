import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Clock3 } from "lucide-react";

import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { buildMetadata } from "@/lib/seo";
import { toolImage } from "@/lib/models";
import { MICRO_MODELS, type MicroModel } from "@/lib/micro-world";
import { HubCard3D } from "@/components/micro-world/hub-card-3d";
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
  liveLabel,
  soonLabel,
}: {
  model: MicroModel;
  locale: string;
  liveLabel: string;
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
          <Image
            src={model.image}
            alt={name}
            fill
            sizes="(max-width: 768px) 100vw, 560px"
            className={cn(
              "object-cover",
              live && "transition-transform duration-500 group-hover:scale-105",
            )}
          />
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
        {live && <HubCard3D modelId={model.id} />}
        <span
          className={cn(
            "absolute top-3 left-3 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
            live
              ? "bg-emerald-400/90 text-emerald-950"
              : "bg-white/15 text-white backdrop-blur",
          )}
        >
          {live ? (
            liveLabel
          ) : (
            <>
              <Clock3 className="size-3" />
              {soonLabel}
            </>
          )}
        </span>
        <span className="absolute right-3 bottom-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
          {scale}
        </span>
      </div>
      <div className="p-5">
        <h2 className="font-display text-2xl font-bold">{name}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {blurb}
        </p>
        {live && (
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
            {liveLabel}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        )}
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

export default async function MicroWorldPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("microWorld");

  return (
    <div className="container-page py-8">
      <ToolViewTracker toolId="micro-world" />
      <header className="mb-8">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">{t("subtitle")}</p>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {t("intro")}
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        {MICRO_MODELS.map((model) => (
          <ModelCard
            key={model.id}
            model={model}
            locale={locale}
            liveLabel={t("openModel")}
            soonLabel={t("comingSoon")}
          />
        ))}
      </div>
    </div>
  );
}
