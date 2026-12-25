import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import { getTagBySlug, listArticles } from "@/server/queries";
import { SectionHeading } from "@/components/section-heading";
import { ArticleGrid } from "@/components/article/article-grid";
import { Pagination } from "@/components/pagination";

const PER_PAGE = 12;

/**
 * Thân chung của trang 1 (`page.tsx`) và các trang sau (`page/[page]/page.tsx`).
 *
 * Số trang đến từ ĐƯỜNG DẪN chứ không từ `searchParams`: đọc `searchParams` là
 * cả route thành động (`private, no-store`), mọi lượt mở đều dựng lại trên
 * Worker và chạm trần 10 ms CPU gói Free → 503 (đo 2026-12-25). Người đọc vẫn
 * thấy `?page=N`; `rewrites()` trong next.config.ts chuyển ngầm.
 */
type ViewProps = { locale: string; slug: string; requestedPage: number };

export async function tagMetadata({
  locale,
  slug,
  requestedPage,
}: ViewProps): Promise<Metadata> {
  const tag = await getTagBySlug(slug);
  // noindex cho slug không tồn tại — xem chú thích ở articles/[slug]/page.tsx
  if (!tag) {
    return { title: "404", robots: { index: false, follow: false } };
  }

  const loc = locale as Locale;
  const name = loc === "en" ? tag.nameEn : tag.name;
  const t = await getTranslations({ locale, namespace: "tag" });

  return buildMetadata({
    title: t("taggedWith", { tag: name }),
    // Mô tả từng trùng y tiêu đề: Google coi đó là thiếu mô tả và tự cắt
    // một đoạn bất kỳ trong trang để thay.
    description: t("metaDescription", { tag: name }),
    path: `/tags/${tag.slug}`,
    locale: loc,
    page: requestedPage,
  });
}

export async function TagView({ locale, slug, requestedPage }: ViewProps) {
  setRequestLocale(locale);

  const tag = await getTagBySlug(slug);
  if (!tag) notFound();

  const loc = locale as Locale;
  const t = await getTranslations("tag");
  const tCategory = await getTranslations("category");

  const name = loc === "en" ? tag.nameEn : tag.name;
  // `page` trả về đã được kẹp vào khoảng trang thật sự có bài
  const { items, page, totalPages } = await listArticles({
    page: requestedPage,
    perPage: PER_PAGE,
    tagSlug: tag.slug,
  });

  return (
    <div className="container-page page-pad">
      <SectionHeading
        as="h1"
        title={t("taggedWith", { tag: name })}
        subtitle={tCategory("articleCount", { count: tag._count.articles })}
      />
      <ArticleGrid articles={items} locale={loc} headingLevel={2} priorityCount={1} />
      <Pagination
        page={page}
        totalPages={totalPages}
        perPage={PER_PAGE}
        itemsOnPage={items.length}
        basePath={`/tags/${tag.slug}`}
        className="mt-14"
      />
    </div>
  );
}
