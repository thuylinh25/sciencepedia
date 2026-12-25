/**
 * Namespace bản dịch được phép xuống client (PERF-01, kiểm toán UX
 * 2026-12-15).
 *
 * Trước đây `NextIntlClientProvider` ở layout không nhận prop
 * `messages` nên next-intl serialize TOÀN BỘ messages (~91 KB JSON
 * gọn, gồm cả admin/nightSky/humanAtlas…) vào RSC payload của MỌI
 * trang — kể cả trang chủ và bài viết, nơi client chỉ cần vài
 * namespace của header/menu/tìm kiếm. Đo production 2026-12-15:
 * payload `self.__next_f` chiếm ~61% HTML trang chủ (484.560 B thô).
 *
 * Nay layout chỉ gửi `GLOBAL_CLIENT_NAMESPACES` (đủ cho header, tab
 * bar, user menu, ⌘K, error boundary và hai đảo client ở trang
 * chủ/hồ sơ). Route nào có Client Component cần namespace riêng thì
 * bọc thêm `ClientMessagesProvider` ở `layout.tsx` của segment đó
 * (xem `client-messages-provider.tsx`); provider lồng nhau của
 * use-intl KHÔNG gộp messages với cha nên provider con tự gộp
 * global + namespace của segment ở phía server.
 *
 * `client-messages.test.ts` quét đồ thị import từ từng `page.tsx`
 * và khoá bất biến: mọi namespace một Client Component với tới được
 * phải nằm trong global hoặc khai ở layout của segment chứa trang.
 * Thêm Client Component dùng namespace mới mà quên khai là test đỏ,
 * thay vì bản dịch lặng lẽ rơi về key trên production.
 */

export const GLOBAL_CLIENT_NAMESPACES = [
  "site",
  "nav",
  "common",
  "auth",
  "search",
  "journey",
  "footer",
] as const;

export type ClientNamespace =
  | (typeof GLOBAL_CLIENT_NAMESPACES)[number]
  | "tools"
  | "home"
  | "glossary"
  | "article"
  | "category"
  | "tag"
  | "solar"
  | "admin"
  | "status"
  | "series"
  | "galaxy"
  | "universe"
  | "models"
  | "zoom"
  | "nightSky"
  | "sky"
  | "explore"
  | "earthClimate"
  | "earthExplorer"
  | "earthIntelligence"
  | "earthLive"
  | "periodicTable"
  | "microWorld"
  | "cell"
  | "cellType"
  | "humanAtlas"
  | "reactionLab"
  | "electronConfig";

/** Lọc messages xuống đúng các namespace được khai, giữ nguyên thứ tự khai. */
export function pickClientMessages(
  messages: Record<string, unknown>,
  namespaces: readonly ClientNamespace[],
): Record<string, unknown> {
  const picked: Record<string, unknown> = {};
  for (const namespace of namespaces) {
    if (namespace in messages) picked[namespace] = messages[namespace];
  }
  return picked;
}
