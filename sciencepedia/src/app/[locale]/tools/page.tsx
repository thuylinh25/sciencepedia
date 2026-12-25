import type { Metadata } from "next";

import { ToolsIndexView, toolsMetadata } from "./tools-index-view";

/** Nội dung chỉ đổi theo deploy. */
export const revalidate = 86400;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return toolsMetadata({ ...(await params), view: "tools" });
}

export default async function ToolsPage({ params }: Props) {
  return <ToolsIndexView {...(await params)} view="tools" />;
}
