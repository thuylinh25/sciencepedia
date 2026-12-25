import type { Metadata } from "next";

import { listArticles } from "@/server/queries";
import { ArticleListView, PER_PAGE, articleListMetadata } from "../../article-list-view";

/** Đích ngầm của `/articles?page=N` (N ≥ 2) — xem `rewrites()` trong next.config.ts. */

export const revalidate = 3600;

type Props = { params: Promise<{ locale: string; page: string }> };

export async function generateStaticParams() {
  try {
    const { totalPages } = await listArticles({ page: 1, perPage: PER_PAGE, sort: "newest" });
    return Array.from({ length: totalPages - 1 }, (_, index) => ({ page: String(index + 2) }));
  } catch (error) {
    console.warn("[build] bỏ qua prerender phân trang bài viết:", (error as Error).message);
    return [];
  }
}

async function viewProps(params: Props["params"]) {
  const { locale, page } = await params;
  return { locale, requestedPage: Math.max(1, Math.trunc(Number(page)) || 1) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return articleListMetadata(await viewProps(params));
}

export default async function ArticlesPagedPage({ params }: Props) {
  return <ArticleListView {...(await viewProps(params))} />;
}
