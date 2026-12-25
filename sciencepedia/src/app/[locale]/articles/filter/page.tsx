import type { Metadata } from "next";

import { ArticleListView, articleListMetadata } from "../article-list-view";

/**
 * Đích ngầm của `/articles` khi có `type`, `reading` hoặc `sort`. Route DUY
 * NHẤT của danh sách bài còn đọc `searchParams`: tổ hợp bộ lọc × số trang quá
 * nhiều để dựng sẵn, nên dựng theo yêu cầu và để edge đệm.
 */

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string; sort?: string; type?: string; reading?: string }>;
};

const pageNumber = (page?: string) => Math.max(1, Number(page) || 1);

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { page } = await searchParams;
  return articleListMetadata({ ...(await params), requestedPage: pageNumber(page) });
}

export default async function ArticlesFilteredPage({ params, searchParams }: Props) {
  const { page, sort, type, reading } = await searchParams;
  return (
    <ArticleListView
      {...(await params)}
      requestedPage={pageNumber(page)}
      sort={sort}
      type={type}
      reading={reading}
    />
  );
}
