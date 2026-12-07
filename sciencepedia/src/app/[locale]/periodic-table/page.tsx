import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import { toolImage } from "@/lib/models";
import { PeriodicTableExplorer } from "@/components/periodic-table/periodic-table";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "periodicTable" });

  return buildMetadata({
    title: t("title"),
    description: t("metaDescription"),
    path: "/periodic-table",
    image: toolImage("/periodic-table"),
    locale: locale as Locale,
  });
}

export default async function PeriodicTablePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("periodicTable");

  return (
    <div className="container-page py-8">
      <ToolViewTracker toolId="periodic-table" />
      <header className="mb-8">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">{t("subtitle")}</p>
      </header>

      <PeriodicTableExplorer />
    </div>
  );
}
