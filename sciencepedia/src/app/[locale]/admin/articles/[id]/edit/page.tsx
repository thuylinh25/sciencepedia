import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import { ArticleForm } from "@/components/admin/article-form";

/* Server action Lưu chạy trong hàm của trang này: kéo ảnh bìa về R2
   (`intakeCover`, tới 20 s) rồi nhờ Gemini tả ảnh (`fillCoverAlt`, tới 15 s)
   có thể vượt hạn mặc định của Vercel. */
export const maxDuration = 60;

export default async function EditArticlePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("admin");
  const loc = locale as Locale;

  const [article, categories, tags, entities, reviewers] = await Promise.all([
    prisma.article.findUnique({
      where: { id },
      include: {
        tags: { select: { tagId: true } },
        sources: { orderBy: [{ tier: "asc" }, { title: "asc" }] },
      },
    }),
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

  if (!article) notFound();

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold tracking-tight">
        {t("edit")}: {article.title}
      </h1>

      <ArticleForm
        articleId={article.id}
        defaultValues={{
          slug: article.slug,
          title: article.title,
          titleEn: article.titleEn ?? "",
          summary: article.summary,
          summaryEn: article.summaryEn ?? "",
          content: article.content,
          contentEn: article.contentEn ?? "",
          coverImage: article.coverImage ?? "",
          coverImageCredit: article.coverImageCredit ?? "",
          coverImageCreditEn: article.coverImageCreditEn ?? "",
          coverImageAlt: article.coverImageAlt ?? "",
          coverImageAltEn: article.coverImageAltEn ?? "",
          sketchfabModelId: article.sketchfabModelId ?? "",
          categoryId: article.categoryId,
          entityId: article.entityId ?? "",
          reviewedById: article.reviewedById ?? "",
          factCheck: article.factCheck,
          sources: article.sources.map((source) => ({
            id: source.id,
            title: source.title,
            url: source.url ?? "",
            publisher: source.publisher ?? "",
            year: source.year ? String(source.year) : "",
            tier: String(source.tier) as "1" | "2" | "3" | "4",
            doi: source.doi ?? "",
            retracted: source.retractedAt !== null,
          })),
          tagIds: article.tags.map((tag) => tag.tagId),
          status: article.status,
          articleType: article.articleType,
          featured: article.featured,
          seoTitle: article.seoTitle ?? "",
          seoDescription: article.seoDescription ?? "",
          seoKeywords: article.seoKeywords ?? "",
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
