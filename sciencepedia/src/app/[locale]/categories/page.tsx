import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import { getCategoryCovers, getRootCategories } from "@/server/queries";
import { SectionHeading } from "@/components/section-heading";
import { CategoryFeatureCard } from "@/components/category/category-feature-card";
import { StaggerGroup, StaggerItem } from "@/components/motion/reveal";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { OrganizationNote } from "@/components/organization-note";
import { toolFieldForCategory } from "@/lib/site-tools";
import { PageShell } from "@/components/page-shell";

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "category" });

  return buildMetadata({
    title: t("title"),
    description: t("subtitle"),
    path: "/categories",
    locale: locale as Locale,
  });
}

export default async function CategoriesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("category");
  const tOrg = await getTranslations("organization");
  const [categories, covers] = await Promise.all([
    getRootCategories(),
    getCategoryCovers(),
  ]);
  const loc = locale as Locale;

  return (
    <PageShell>
      <SectionHeading as="h1" title={t("title")} subtitle={t("subtitle")} />

      {/* IA-02: bốn trục tổ chức liên hệ ra sao + link chéo. */}
      <OrganizationNote
        text={tOrg("categoriesNote")}
        links={[
          { href: "/tools", label: tOrg("browseTools") },
          { href: "/series", label: tOrg("browseSeries") },
        ]}
      />

      <StaggerGroup className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => (
          <StaggerItem key={category.id} className="h-full">
            <div className="flex h-full flex-col gap-3">
              {/* Thẻ ảnh giống khối "Duyệt theo lĩnh vực" ở trang chủ —
                  Linh chọn 2026-12-04 sau khi thấy trang này chỉ có thẻ
                  icon trong khi mọi lĩnh vực đều đã có ảnh bìa. Hàng chip
                  danh mục con ở dưới giữ nguyên. */}
              <CategoryFeatureCard
                category={category}
                coverImage={covers[category.slug]}
                locale={loc}
              />

              {/* IA-02: danh mục → lĩnh vực công cụ tương ứng; vật lý và
                  công nghệ & kỹ thuật chưa có mô phỏng thì nói rõ. */}
              {(() => {
                const field = toolFieldForCategory(category.slug);
                if (field) {
                  return (
                    <Link
                      href={`/tools#tools-field-${field}`}
                      className="inline-flex min-h-11 items-center px-1 text-sm font-medium text-primary-strong hover:underline"
                    >
                      {tOrg("toolsInField")} →
                    </Link>
                  );
                }
                // Chỉ hai danh mục gốc đã biết là chưa có mô phỏng mới
                // ghi chú; slug lạ (dữ liệu mới) thì im lặng thay vì đoán.
                return category.slug === "vat-ly" ||
                  category.slug === "cong-nghe-va-ky-thuat" ? (
                  <p className="flex min-h-11 items-center px-1 text-sm text-muted-foreground">
                    {tOrg("noToolsYet")}
                  </p>
                ) : null;
              })()}

              {category.children.length > 0 && (
                <div className="flex flex-wrap gap-1.5 px-1">
                  {category.children.map((child) => (
                    <Link key={child.id} href={`/categories/${child.slug}`}>
                      <Badge
                        variant="outline"
                        className="transition-colors hover:border-accent hover:bg-accent/10"
                      >
                        {loc === "en" ? child.nameEn : child.name}
                        <span className="ml-1 text-muted-foreground">
                          {child._count.articles}
                        </span>
                      </Badge>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </StaggerItem>
        ))}
      </StaggerGroup>
    </PageShell>
  );
}
