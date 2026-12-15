import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";

import {
  GLOBAL_CLIENT_NAMESPACES,
  pickClientMessages,
  type ClientNamespace,
} from "./client-messages";

/**
 * Provider bản dịch phía client đã cắt gọn theo route (PERF-01) —
 * lý do và bất biến được test khoá ở `client-messages.ts`.
 *
 * Layout gốc dùng không prop (chỉ namespace toàn cục); layout của
 * từng segment truyền thêm namespace mà Client Component của route
 * đó cần. Gộp global + segment tại đây vì provider lồng nhau của
 * use-intl thay thế chứ không gộp messages của provider cha.
 */
export async function ClientMessagesProvider({
  namespaces = [],
  children,
}: {
  namespaces?: readonly ClientNamespace[];
  children: ReactNode;
}) {
  const messages = await getMessages();
  return (
    <NextIntlClientProvider
      messages={pickClientMessages(messages, [
        ...GLOBAL_CLIENT_NAMESPACES,
        ...namespaces,
      ])}
    >
      {children}
    </NextIntlClientProvider>
  );
}
