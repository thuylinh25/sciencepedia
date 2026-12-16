import type { ReactNode } from "react";
import { setRequestLocale } from "next-intl/server";

import { ClientMessagesProvider } from "@/i18n/client-messages-provider";

/**
 * Namespace bản dịch client riêng của segment này (PERF-01): layout
 * gốc chỉ gửi namespace toàn cục, Client Component ở đây cần thêm
 * các namespace dưới. Bất biến được khoá bởi
 * `src/i18n/client-messages.test.ts` — thêm namespace mới ở đây
 * cùng PR với component dùng nó.
 */
export default async function SegmentLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <ClientMessagesProvider locale={locale} namespaces={["article", "glossary", "series", "sky", "solar"]}>
      {children}
    </ClientMessagesProvider>
  );
}
