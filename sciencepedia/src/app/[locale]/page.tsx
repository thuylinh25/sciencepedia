import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import {
  getAllCategories,
  getDailyPick,
  getFeaturedArticles,
  getLatestArticles,
  getPopularArticles,
  getCategoryCovers,
  getRootCategories,
  getSiteStats,
  getTagsWithArticles,
} from "@/server/queries";

import { Hero } from "@/components/home/hero";
import { ContinueExplore } from "@/components/home/continue-explore";
import { ScaleRail } from "@/components/home/scale-rail";
import { InteractiveExplore } from "@/components/home/interactive-explore";
import { DiscoverToday } from "@/components/home/discover-today";
import { SectionHeading } from "@/components/section-heading";
import { ArticleCard } from "@/components/article/article-card";
import { ArticleGrid } from "@/components/article/article-grid";
import { CategoryFeatureCard } from "@/components/category/category-feature-card";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/motion/reveal";

/**
 * "Bài của hôm nay" đổi theo ngày ở tầng query, nhưng trang chủ được prerender
 * nên bản HTML tĩnh sẽ giữ nguyên bài của NGÀY BUILD cho tới lần deploy sau nếu
 * không có `revalidate` hữu hạn. Một giờ là trần thời gian trễ sau nửa đêm.
 * Vẫn là ISR — không SSR, không fetch phía client.
 */
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "site" });

  return buildMetadata({
    title: `${t("name")} — ${t("tagline")}`,
    description: t("description"),
    path: "/",
    locale: locale as Locale,
  });
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("home");
  const [
    featured,
    latest,
    categories,
    stats,
    dailyPick,
    popularRaw,
    chipTags,
    allCategories,
    categoryCovers,
  ] = await Promise.all([
    getFeaturedArticles(5),
    getLatestArticles(6),
    getRootCategories(),
    getSiteStats(),
    getDailyPick(),
    // Lấy dư một bài để còn chỗ loại bài của hôm nay ra: cùng một bài xuất hiện
    // hai lần trong cùng một khối là lỗi thấy được.
    getPopularArticles(4),
    getTagsWithArticles(64),
    getAllCategories(),
    getCategoryCovers(),
  ]);

  const [heroArticle, ...restFeatured] = featured;
  const popular = popularRaw
    .filter((item) => item.id !== dailyPick.article?.id)
    .slice(0, 3);

  return (
    <>
      {/* Lớp nền môi trường toàn trang chủ (sao tĩnh + tinh vân trôi
          chậm, CSS thuần — xem `.home-ambient` trong globals.css). Chỉ
          trang chủ trả chi phí này. */}
      <div aria-hidden className="home-ambient" />

      <Hero />

      {/* Rail "Tiếp tục khám phá" (2026-12-09, Medium #6): chỉ render
          khi máy người xem có tiến độ thật trong kho tổng quát
          (`lib/progress.ts`) — người mới không thấy gì ở đây, người
          quay lại thấy đúng việc đang dở. Client component, tự ẩn
          trong HTML tĩnh. Xem `continue-explore.tsx`. */}
      <ContinueExplore />

      {/* Thanh hành trình kích thước — CTA thật của hero không nút: tám
          trạm, mỗi trạm một cửa vào trải nghiệm ở tầng kích thước đó.
          Xem `scale-rail.tsx`. */}
      <ScaleRail />

      {/* "Trải nghiệm nổi bật": từ 2026-12-09 (Medium #5) khối này chỉ
          còn một thẻ chủ lực mỗi thế giới ở dạng compact — thanh hành
          trình ngay trên là chỉ mục công cụ duy nhất của trang chủ,
          mục lục đầy đủ nằm ở trang `/tools`. Xem
          `interactive-explore.tsx`. */}
      <InteractiveExplore />

      {/* ---------------------------------------------------- Nổi bật */}
      {heroArticle && (
        <section className="container-page section-gap">
          <SectionHeading
            title={t("featured")}
            subtitle={t("featuredSubtitle")}
            href="/articles"
            linkLabel={t("seeAllArticles")}
          />

          <Reveal>
            <ArticleCard
              article={heroArticle}
              locale={locale as Locale}
              variant="hero"
              priority
            />
          </Reveal>

          {restFeatured.length > 0 && (
            <StaggerGroup className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {restFeatured.map((article) => (
                <StaggerItem key={article.id} className="h-full">
                  <ArticleCard
                    article={article}
                    locale={locale as Locale}
                    className="h-full"
                  />
                </StaggerItem>
              ))}
            </StaggerGroup>
          )}
        </section>
      )}

      {/* ------------------------------------------- Khám phá hôm nay */}
      <DiscoverToday
        article={dailyPick.article}
        popular={popular}
        tags={chipTags}
        categories={allCategories}
        total={stats.articles}
        locale={locale as Locale}
      />

      {/* ---------------------------------------------------- Lĩnh vực */}
      <section className="container-page section-gap">
        <SectionHeading
          title={t("browseCategories")}
          subtitle={t("browseCategoriesSubtitle")}
        />
        <StaggerGroup className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category, index) => (
            <StaggerItem key={category.id} className="h-full">
              <CategoryFeatureCard
                category={category}
                coverImage={categoryCovers[category.slug]}
                locale={locale as Locale}
                priority={index === 0}
                className="h-full"
              />
            </StaggerItem>
          ))}
        </StaggerGroup>
      </section>

      {/* --------------------------------------------------- Mới xuất bản */}
      <section className="container-page section-gap">
        <SectionHeading
          title={t("latest")}
          subtitle={t("latestSubtitle")}
          href="/articles"
          linkLabel={t("featured")}
        />
        <ArticleGrid articles={latest} locale={locale as Locale} />
      </section>
    </>
  );
}
