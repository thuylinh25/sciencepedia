import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { toolImage } from "@/lib/models";
import { ZoomJourney } from "@/components/zoom/zoom-journey";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "zoom" });

  return buildMetadata({
    title: t("title"),
    description: t("subtitle"),
    path: "/zoom",
    image: toolImage("/zoom"),
    locale: locale as Locale,
  });
}

export default async function ZoomPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("zoom");

  return (
    <div className="container-page py-8">
      <ToolViewTracker toolId="zoom" />
      <JsonLd
        data={toolJsonLd({
          title: t("title"),
          description: t("subtitle"),
          url: absoluteUrl(`/${locale}/zoom`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            { name: t("title"), url: absoluteUrl(`/${locale}/zoom`) },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />

      <header className="mb-5">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          {t("title")}
        </h1>
        <p className="mt-2 text-muted-foreground">{t("subtitle")}</p>
      </header>

      <ZoomJourney />
    </div>
  );
}
