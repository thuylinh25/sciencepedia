import type { ReactNode } from "react";
import { setRequestLocale } from "next-intl/server";

import { ClientMessagesProvider } from "@/i18n/client-messages-provider";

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
    <ClientMessagesProvider locale={locale} namespaces={["earthIntelligence"]}>
      {children}
    </ClientMessagesProvider>
  );
}
