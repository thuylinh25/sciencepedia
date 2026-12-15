import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import { ArticleForm } from "@/components/admin/article-form";

/* Server action Lưu chạy trong hàm của trang này: kéo ảnh bìa về R2
   (`intakeCover`, tới 20 s) rồi nhờ Gemini tả ảnh (`fillCoverAlt`, tới 15 s)
   có thể vượt hạn mặc định của Vercel. */
export const maxDuration = 60;

export default async function NewArticlePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("admin");
  const loc = locale as Locale;

  const [categories, tags, entities, reviewers] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ order: "asc" }, { name: "asc" }] }),
    prisma.tag.findMany({ orderBy: { name: "asc" } }),
    prisma.entity.findMany({
      orderBy: { canonicalName: "asc" },
      select: { id: true, canonicalName: true, canonicalNameEn: true },
    }),
    prisma.user.findMany({
      where: { role: { in: ["EDITOR", "ADMIN"] } },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold tracking-tight">
        {t("newArticle")}
      </h1>

      <ArticleForm
        defaultValues={{
          slug: "",
          title: "",
          titleEn: "",
          summary: "",
          summaryEn: "",
          content: "",
          contentEn: "",
          coverImage: "",
          coverImageCredit: "",
          coverImageCreditEn: "",
          coverImageAlt: "",
          coverImageAltEn: "",
          sketchfabModelId: "",
          categoryId: categories[0]?.id ?? "",
          entityId: "",
          reviewedById: "",
          factCheck: "PENDING",
          sources: [],
          tagIds: [],
          status: "DRAFT",
          articleType: "CONCEPT",
          featured: false,
          seoTitle: "",
          seoDescription: "",
          seoKeywords: "",
        }}
        categories={categories.map((category) => ({
          id: category.id,
          name: loc === "en" ? category.nameEn : category.name,
          color: category.color,
        }))}
        tags={tags.map((tag) => ({
          id: tag.id,
          name: loc === "en" ? tag.nameEn : tag.name,
          color: tag.color,
        }))}
        entities={entities.map((entity) => ({
          id: entity.id,
          name: loc === "en" ? entity.canonicalNameEn : entity.canonicalName,
        }))}
        reviewers={reviewers.map((reviewer) => ({
          id: reviewer.id,
          name: reviewer.name ?? reviewer.id,
        }))}
      />
    </div>
  );
}
