import type { Metadata } from "next";

import { ToolsIndexView, toolsMetadata } from "../tools-index-view";

/** Đích ngầm của `/tools?view=models` — xem `rewrites()` trong next.config.ts. */

/** Nội dung chỉ đổi theo deploy. */
export const revalidate = 86400;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return toolsMetadata({ ...(await params), view: "models" });
}

export default async function ToolsModelsPage({ params }: Props) {
  return <ToolsIndexView {...(await params)} view="models" />;
}
