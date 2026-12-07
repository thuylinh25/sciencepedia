import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import { toolImage } from "@/lib/models";
import { ClimateExperience } from "@/components/climate/climate-experience";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "earthClimate" });

  return buildMetadata({
    title: t("title"),
    description: t("metaDescription"),
    path: "/earth-climate",
    image: toolImage("/earth-climate"),
    locale: locale as Locale,
  });
}

export default async function EarthClimatePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="container-page py-6 lg:py-8">
      <ToolViewTracker toolId="earth-climate" />
      <ClimateExperience />
    </div>
  );
}
