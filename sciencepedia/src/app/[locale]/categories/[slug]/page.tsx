import type { Metadata } from "next";

import { getAllCategories } from "@/server/queries";
import { CategoryView, categoryMetadata } from "./category-view";

export const revalidate = 3600;

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateStaticParams() {
  try {
    const rows = await getAllCategories();
    return rows.map(({ slug }) => ({ slug }));
  } catch (error) {
    console.warn("[build] bỏ qua prerender danh mục:", (error as Error).message);
    return [];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return categoryMetadata({ ...(await params), requestedPage: 1 });
}

export default async function CategoryPage({ params }: Props) {
  return <CategoryView {...(await params)} requestedPage={1} />;
}
