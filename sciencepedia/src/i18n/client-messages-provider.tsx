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
  locale,
  children,
}: {
  namespaces?: readonly ClientNamespace[];
  /**
   * DELTA-A6: locale tường minh từ params của layout. Không truyền thì
   * `getMessages()` phải đọc header `x-next-intl-locale` qua
   * `headers()` — một dynamic API khiến MỌI trang mất prerender/ISR
   * và trả HTML `private, no-store` (đo 2026-12-16, cả hai host;
   * `dynamic = "error"` xác nhận route dùng `headers`).
   * `setRequestLocale` không cứu được ở đây vì layout/page render ở
   * các phạm vi cache React khác nhau.
   */
  locale?: string;
  children: ReactNode;
}) {
  const messages = await getMessages(locale ? { locale } : undefined);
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
