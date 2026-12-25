import type { Metadata } from "next";

import { ArticleListView, articleListMetadata } from "./article-list-view";

/** Không đọc `searchParams`: số trang và bộ lọc đi qua `rewrites()`. */
export const revalidate = 3600;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return articleListMetadata({ ...(await params), requestedPage: 1 });
}

export default async function ArticlesPage({ params }: Props) {
  return <ArticleListView {...(await params)} requestedPage={1} />;
}
