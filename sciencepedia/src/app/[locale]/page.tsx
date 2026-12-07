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

import { MICRO_MODELS } from "@/lib/micro-world";
import { PLANETS } from "@/lib/solar-data";
import { Hero } from "@/components/home/hero";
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

  /* Số mô hình cho dải số liệu hero: đếm entry "live" của chính registry
     hub Thế giới vi mô — thêm mô hình là số tự tăng, đúng quy tắc số trên
     trang chủ phải tự tính. 118 nguyên tố là hằng số của bảng tuần hoàn
     (số nguyên tố hoá học đã biết), khai báo một chỗ duy nhất ở đây. */
  const liveModelCount = MICRO_MODELS.filter((m) => m.status === "live").length;
  const ELEMENT_COUNT = 118;

  return (
    <>
      {/* Lớp nền môi trường toàn trang chủ (sao tĩnh + tinh vân trôi
          chậm, CSS thuần — xem `.home-ambient` trong globals.css). Chỉ
          trang chủ trả chi phí này. */}
      <div aria-hidden className="home-ambient" />

      <Hero
        articles={stats.articles}
        models={liveModelCount}
        elements={ELEMENT_COUNT}
        planets={PLANETS.length}
        fields={stats.categories}
      />

      {/* Thanh hành trình kích thước — CTA thật của hero không nút: tám
          trạm, mỗi trạm một cửa vào trải nghiệm ở tầng kích thước đó.
          Xem `scale-rail.tsx`. */}
      <ScaleRail />

      {/* Ngay dưới hero, trên bài nổi bật: đây là câu trả lời cho "trang này
          làm được gì", và nó phải đến trước danh sách bài đọc.

          Khối này là thứ ĐẦU TIÊN sau hero. Số liệu của trang nằm trong
          chính hero dưới dạng badge nhỏ (từ 2026-12-04, brief định vị đa
          lĩnh vực) chứ không thành một thanh riêng chen giữa hero và khối
          này — hai lượt thử thanh số liệu độc lập trước đây đều bắt người
          đọc cuộn qua một bảng số trước khi tới câu trả lời đó. */}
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
