import type { Metadata } from "next";

import { getAllTags } from "@/server/queries";
import { TagView, tagMetadata } from "./tag-view";

export const revalidate = 3600;

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateStaticParams() {
  try {
    const rows = await getAllTags();
    return rows.map(({ slug }) => ({ slug }));
  } catch (error) {
    console.warn("[build] bỏ qua prerender thẻ:", (error as Error).message);
    return [];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return tagMetadata({ ...(await params), requestedPage: 1 });
}

export default async function TagPage({ params }: Props) {
  return <TagView {...(await params)} requestedPage={1} />;
}
