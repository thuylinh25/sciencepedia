import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import { assetUrl } from "@/lib/asset";
import { CELL_TYPE_IDS, cellTypeById } from "@/lib/cell/cell-types";
import { CellTypeViewer } from "@/components/micro-world/cell-type-viewer";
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

  return (
    <div className="container-page py-8">
      {/* Lượt xem tính cho công cụ Thế giới vi mô — các trang tế bào là một
          phần của hub đó, không phải công cụ riêng trong registry. */}
      <ToolViewTracker toolId="micro-world" />
      <header className="mb-5">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          {locale === "en" ? cellType.name.en : cellType.name.vi}
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          {locale === "en" ? cellType.tagline.en : cellType.tagline.vi}
        </p>
      </header>

      <CellTypeViewer type={cellType} />
    </div>
  );
}
