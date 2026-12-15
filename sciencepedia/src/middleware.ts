import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";

import { routing } from "@/i18n/routing";
import { isNoindexHost } from "@/lib/host-robots";

const intlMiddleware = createMiddleware(routing);

export default function middleware(request: NextRequest) {
  const response = intlMiddleware(request);
  // Bản xem trước workers.dev không được vào chỉ mục trong lúc dual-run
  // (delta audit A4) — xem lý do + điều kiện gỡ ở lib/host-robots.ts.
  // Vercel/domain thật không khớp hậu tố nên không đổi hành vi.
  if (isNoindexHost(request.headers.get("host"))) {
    response.headers.set("X-Robots-Tag", "noindex");
  }
  return response;
}

export const config = {
  // Bỏ qua api, _next, và mọi file tĩnh có phần mở rộng
  matcher: ["/", "/(vi|en)/:path*", "/((?!api|_next|_vercel|.*\..*).*)"],
};
