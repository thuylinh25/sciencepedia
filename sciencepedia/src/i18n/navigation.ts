import { createElement, type ComponentProps } from "react";
import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

const navigation = createNavigation(routing);
const IntlLink = navigation.Link;

type LinkProps = ComponentProps<typeof IntlLink>;

/**
 * Mặc định tắt prefetch toàn site.
 *
 * Header/footer/tab đáy có hàng chục Link; prefetch mặc định của Next
 * bắn RSC request cho mọi đích trong viewport ở mỗi lượt xem. Trên
 * Cloudflare Workers Free, mỗi biến thể RSC cache-miss đều nạp Next và
 * góp phần chạm trần CPU 10ms (email 23/12/2026: ≥1.000 lượt/24h).
 * Điều hướng khi bấm vẫn dùng client router như cũ; chỉ bỏ tải trước.
 * Nơi nào thật sự cần prefetch có thể truyền `prefetch` tường minh.
 */
export function Link(props: LinkProps) {
  return createElement(IntlLink, { prefetch: false, ...props });
}

export const { redirect, usePathname, useRouter, getPathname } = navigation;
