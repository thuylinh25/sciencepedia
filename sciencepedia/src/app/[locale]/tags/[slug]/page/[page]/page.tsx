import type { Metadata } from "next";

import { TagView, tagMetadata } from "../../tag-view";

/** Đích ngầm của `?page=N` (N ≥ 2) — xem `rewrites()` trong next.config.ts. */

export const revalidate = 3600;

type Props = { params: Promise<{ locale: string; slug: string; page: string }> };

// Mảng rỗng vẫn phải khai: thiếu nó thì route dựng theo từng request thay vì ISR.
export async function generateStaticParams() {
  return [];
}

async function viewProps(params: Props["params"]) {
  const { locale, slug, page } = await params;
  return { locale, slug, requestedPage: Math.max(1, Math.trunc(Number(page)) || 1) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return tagMetadata(await viewProps(params));
}

export default async function TagPagedPage({ params }: Props) {
  return <TagView {...(await viewProps(params))} />;
}
