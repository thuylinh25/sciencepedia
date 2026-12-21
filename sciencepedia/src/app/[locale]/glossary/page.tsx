import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { breadcrumbJsonLd, buildMetadata, collectionPageJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/utils";
import { getGlossaryIndex } from "@/server/glossary";
import { JsonLd } from "@/components/json-ld";
import { Breadcrumb } from "@/components/breadcrumb";
import { SectionHeading } from "@/components/section-heading";
import { GlossaryIndex } from "@/components/glossary/glossary-index";

/**
 * Mục lục từ điển — trang đích của `/glossary`.
 *
 * Tồn tại vì kiểm toán 2026-12-08 (M1): trước đây route này không có, Next
 * trả về khung trang rỗng với HTTP 200 — một soft-404 — và mọi thuật ngữ
 * chỉ tới được qua link trực tiếp trong bài. Trang này đọc CÙNG nguồn dữ
 * liệu với trang chi tiết (`getGlossaryIndex` trong `@/server/glossary`)
 * nên số lượng và định nghĩa không thể lệch nhau.
 */
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "glossary" });

  return buildMetadata({
    title: t("indexHeading"),
    description: t("indexDescription"),
    path: "/glossary",
    locale: locale as Locale,
  });
}

export default async function GlossaryIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc = locale as Locale;

  const t = await getTranslations("glossary");
  const tCommon = await getTranslations("common");
  const entries = await getGlossaryIndex(loc);
  const url = absoluteUrl(`/${locale}/glossary`);

  return (
    <div className="container-page py-16">
      <JsonLd
        data={collectionPageJsonLd({
          name: t("indexHeading"),
          description: t("indexDescription"),
          url,
          locale: loc,
          items: entries.map((entry) => ({
            name: entry.term,
            url: absoluteUrl(`/${locale}/glossary/${entry.slug}`),
          })),
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
          { name: t("title"), url },
        ])}
      />

      <Breadcrumb
        items={[{ label: tCommon("home"), href: "/" }, { label: t("title") }]}
      />

      <div className="mt-6">
        <SectionHeading as="h1" title={t("indexHeading")} />
        <p className="mt-3 max-w-2xl leading-relaxed text-pretty text-muted-foreground">
          {t("indexIntro")}
        </p>
      </div>

      <div className="mt-10">
        {entries.length === 0 ? (
          <p className="rounded-2xl border px-5 py-6 text-muted-foreground">
            {t("empty")}
          </p>
        ) : (
          <GlossaryIndex entries={entries} locale={loc} />
        )}
      </div>
    </div>
  );
}
