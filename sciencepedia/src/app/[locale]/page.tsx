import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import {
  getDailyPick,
  getFeaturedArticles,
  getPopularArticles,
  getCategoryCovers,
  getRootCategories,
} from "@/server/queries";

import { HomeCarousel } from "@/components/home/home-carousel";
import { SearchHeroForm } from "@/components/search/search-hero-form";
import { ScaleRail } from "@/components/home/scale-rail";
import { InteractiveExplore } from "@/components/home/interactive-explore";
import { DiscoverToday } from "@/components/home/discover-today";
import { SectionHeading } from "@/components/section-heading";
import { ArticleCard } from "@/components/article/article-card";
import { CategoryFeatureCard } from "@/components/category/category-feature-card";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/motion/reveal";
import { FEATURED_SERIES_SLUGS, SERIES } from "@/lib/series";
import { pick } from "@/lib/i18n-content";
import { SeriesStrip } from "@/components/home/series-strip";
import { AmbientAnimationPause } from "@/components/home/ambient-animation-pause";
import { Section } from "@/components/page-shell";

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
  const tSeries = await getTranslations("series");
  const [featured, categories, dailyPick, popularRaw, categoryCovers] =
    await Promise.all([
      getFeaturedArticles(5),
      getRootCategories(),
      getDailyPick(),
      // Lấy dư một bài để còn chỗ loại bài của hôm nay ra: cùng một bài xuất hiện
      // hai lần trong cùng một khối là lỗi thấy được.
      getPopularArticles(4),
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
      <AmbientAnimationPause />

      <HomeCarousel
        text={t.raw("carousel")}
        searchForm={<SearchHeroForm locale={locale as Locale} />}
      />

      {/* Rail "Tiếp tục khám phá" từng đứng ở đây; chủ sản phẩm ra
          lệnh gỡ khỏi trang chủ 2026-12-09 và điểm ghi tiến độ mồ côi
          của nó đã gỡ hẳn ở P1-8 (docs/decisions/). Dấu vết còn sống
          ở bề mặt riêng của chúng: hub vi mô, học chòm sao. */}

      {/* Thanh hành trình kích thước — CTA thật của hero không nút: tám
          trạm, mỗi trạm một cửa vào trải nghiệm ở tầng kích thước đó.
          Xem `scale-rail.tsx`. */}
      <ScaleRail />

      {/* "Khám phá tương tác": lưới bento đầy đủ 12 công cụ theo ba
          thế giới. PR #339 (Medium #5) từng rút xuống 3 thẻ nổi bật;
          chủ sản phẩm xem bản live desktop 2026-12-09 và ra lệnh khôi
          phục lưới đầy đủ — xem `interactive-explore.tsx`. */}
      <InteractiveExplore />

      {/* IA-03: dải Series gọn ngay sau lưới khám phá — bốn series nổi
          bật dùng chung dữ liệu footer, thẻ hiện tiến độ/đọc tiếp. */}
      <Section>
        <SectionHeading
          title={t("seriesTitle")}
          subtitle={t("seriesSubtitle")}
          href="/series"
          linkLabel={t("seeAllSeries")}
        />
        <SeriesStrip
          series={FEATURED_SERIES_SLUGS.map((slug) =>
            SERIES.find((item) => item.slug === slug),
          )
            .filter((item) => item !== undefined)
            .map((item) => ({
              slug: item.slug,
              title: pick(locale as Locale, item.title, item.titleEn),
              description: pick(
                locale as Locale,
                item.description,
                item.descriptionEn,
              ),
              coverImage: item.coverImage,
              articleSlugs: [...item.articleSlugs],
              articleCountLabel: tSeries("articleCount", {
                count: item.articleSlugs.length,
              }),
              startLabel: tSeries("start"),
              readAgainLabel: tSeries("readAgain"),
            }))}
        />
      </Section>

      {/* ---------------------------------------------------- Nổi bật */}
      {heroArticle && (
        /* `id="featured"`: footer trỏ "Bài viết nổi bật" về đúng mục này
           (/#featured) — trước đây không có neo, nên liên kết đó không có
           đích thật nào ngoài trang bài viết vốn xếp theo ngày. */
        <Section id="featured">
          <SectionHeading
            title={t("featured")}
            subtitle={t("featuredSubtitle")}
            href="/articles"
            linkLabel={t("seeAllArticles")}
          />

          <Reveal>
            {/* Không `priority` (Major #5d, 2026-12-09): thẻ này nằm dưới
                hero + thanh hành trình + lưới 12 công cụ — ngoài màn hình
                đầu tiên. `priority` từng khiến Next preload ảnh bìa này với
                fetchPriority high, tranh băng thông với ảnh hero (LCP
                thật). Ảnh vẫn lazy theo mặc định của CoverImage. */}
            <ArticleCard article={heroArticle} locale={locale as Locale} variant="hero" />
          </Reveal>

          {restFeatured.length > 0 && (
            <StaggerGroup className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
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
        </Section>
      )}

      {/* ------------------------------------------- Khám phá hôm nay */}
      <DiscoverToday
        article={dailyPick.article}
        popular={popular}
        locale={locale as Locale}
      />

      {/* ---------------------------------------------------- Lĩnh vực */}
      <Section>
        <SectionHeading
          title={t("browseCategories")}
          subtitle={t("browseCategoriesSubtitle")}
          href="/categories"
        />
        {/* Không thẻ nào ở đây được `priority` (Major #5d): mục này ở gần
            cuối trang, preload ảnh bìa của nó chỉ tranh tải với hero. */}
        <StaggerGroup className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <StaggerItem key={category.id} className="h-full">
              <CategoryFeatureCard
                category={category}
                coverImage={categoryCovers[category.slug]}
                locale={locale as Locale}
                className="h-full"
              />
            </StaggerItem>
          ))}
        </StaggerGroup>
      </Section>

      {/* Không còn section công cụ chốt trang (audit P2-1, 2026-12-14):
          trang chủ từng giới thiệu công cụ ở BA lớp — thanh hành trình
          kích thước, lưới bento "Khám phá tương tác", rồi dải 6 thẻ
          "Khám phá bằng tương tác" lặp nguyên văn một tập con của lưới.
          Lớp thứ ba bị gỡ; hai lớp còn lại giữ nguyên giá trị riêng:
          hành trình theo thang kích thước và mục lục bento đầy đủ.
          Mục lục tra cứu đầy đủ sống ở /tools. */}
    </>
  );
}
