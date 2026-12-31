"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { BookOpen, Compass, Home, Search } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import { isFocusedRoute } from "@/lib/auth-routes";
import { SITE_TOOLS } from "@/lib/site-tools";
import { cn } from "@/lib/utils";

/**
 * Thanh tab dưới đáy — điều hướng cố định trên điện thoại (kiểm toán UX
 * di động 2026-12-09, Medium #1 / §1 / §13.3; mockup đã duyệt
 * `medium-tabbar-home.html` khung A).
 *
 * Trước PR này site không có điều hướng cố định nào trên điện thoại:
 * layout chỉ render header → main → footer, nên mọi lần chuyển công cụ
 * đều phải mở ngăn kéo hamburger toàn màn hình rồi cuộn qua ~20 hàng.
 * Các tab ở đây là các đích người dùng điện thoại cần tới được bằng một
 * chạm ở MỌI trang: Trang chủ, Hành trình (`/zoom`), Công cụ (`/tools`
 * — mục lục nhóm theo thế giới), Bài viết, Tìm kiếm (trang `/search`
 * sẵn có).
 *
 * Tab Hành trình thêm 2026-12-10 (kiểm toán UX di động + redesign đã
 * duyệt): `/zoom` là trải nghiệm thể hiện USP nguyên văn của site
 * nhưng trước đó không có cửa vào hạng nhất nào trên điện thoại — nó
 * chỉ "thuộc họ Công cụ" một cách lặng lẽ. Nhãn tab là khoá riêng
 * `nav.journeyTab` ("Hành trình") vì `nav.zoom` ("Hành trình thu
 * phóng") quá dài cho một ô tab ~72px; icon `Scaling` lấy từ chính
 * entry `/zoom` trong `SITE_TOOLS` để tab và registry không lệch nhau.
 *
 * ## Tab đang active
 *
 * - Trang chủ: chỉ đúng `/`.
 * - Hành trình: `/zoom` và mọi route con của nó. Nó được kiểm tra
 *   TRƯỚC họ Công cụ: `/zoom` nằm trong `SITE_TOOLS` nên phép so khớp
 *   tiền tố của tab Công cụ sẽ nuốt nó nếu không có thứ tự ưu tiên này
 *   (trước 2026-12-10 tab Công cụ sáng sai khi ở `/zoom`).
 * - Công cụ: `/tools` HOẶC bất kỳ route công cụ nào trong `SITE_TOOLS`
 *   (so khớp tiền tố theo href) — đang ở trong một công cụ thì tab Công
 *   cụ vẫn sáng, vì đó là "họ" điều hướng của trang hiện tại (§13.3:
 *   "active tab = current tool family"). Danh sách lấy từ registry chứ
 *   không chép tay, nên thêm công cụ mới là tab tự nhận diện. Mô hình
 *   con của Thế giới vi mô (kể cả tế bào động vật, IA-10) nằm dưới
 *   tiền tố `/micro-world` nên tự thuộc họ này — bất biến đó bị test
 *   `design-scale.test.ts` khoá (TOOL-20).
 * - Bài viết: `/articles` và mọi trang chi tiết bài viết dưới nó.
 * - Tìm kiếm: `/search`.
 *
 * ## Hai chi tiết cấu trúc
 *
 * - Component render kèm một khoảng đệm trong luồng trang (phần tử đầu
 *   tiên): thanh tab là `fixed` nên không tự chiếm chỗ, và không có đệm
 *   thì nó che mất cuối footer trên điện thoại. Cả thanh lẫn đệm đều
 *   `lg:hidden` — trên màn hình rộng điều hướng đã có header.
 * - Trên các route xác thực (`isFocusedRoute`, cùng danh sách khiến
 *   footer rút đi ở `FooterSlot`) cả hai đều không render: những trang
 *   ấy là khung một việc duy nhất, tự có footer pháp lý riêng.
 */

/**
 * Nhãn tab tự co vừa ô (Linh chụp Facebook 20:49 22/12/2026): chữ
 * 11px CỐ ĐỊNH vẫn bị trình duyệt trong Facebook thổi phồng theo
 * phóng chữ hệ thống (WebView nhân cỡ chữ bất kể px/rem), năm nhãn
 * dính vào nhau và tràn mép. Đo bề rộng thật của nhãn sau khi vẽ,
 * rộng hơn ô thì thu nhỏ bằng transform đúng tỉ lệ thiếu — máy
 * thường tỉ lệ 1 (không đổi hình), máy phóng chữ lớn nhãn vẫn trọn
 * chữ, không dính, không tràn, không ellipsis cắt cụt.
 */
function FitTabLabel({ label }: { label: string }) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const text = textRef.current;
    if (!wrap || !text) return;
    const measure = () => {
      const available = wrap.clientWidth - 4;
      const width = text.offsetWidth;
      if (available > 0 && width > 0) {
        setScale(Math.min(1, available / width));
      }
    };
    measure();
    const raf = requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    observer.observe(text);
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, [label]);

  return (
    <span
      ref={wrapRef}
      className="flex h-[16px] w-full max-w-full items-center justify-center overflow-hidden"
    >
      <span
        ref={textRef}
        className="inline-block whitespace-nowrap"
        style={{ transform: `scale(${scale})`, transformOrigin: "center" }}
      >
        {label}
      </span>
    </span>
  );
}

/* Ô nhãn cao 16px, không phải 12px: tiếng Việt có dấu trên lẫn dấu dưới
   ("Công cụ", "Tìm kiếm"), ô sát cỡ chữ 11px là cắt mất dấu nặng. */
export function BottomTabBar() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  if (isFocusedRoute(pathname)) return null;

  /* `/zoom` có tab riêng (Hành trình) — phải thắng phép so khớp họ
     Công cụ bên dưới, vì href của nó cũng nằm trong SITE_TOOLS. */
  const isZoomRoute = pathname === "/zoom" || pathname.startsWith("/zoom/");
  const zoomTool = SITE_TOOLS.find((tool) => tool.href === "/zoom");

  const isToolRoute =
    !isZoomRoute &&
    SITE_TOOLS.some(
      (tool) => pathname === tool.href || pathname.startsWith(`${tool.href}/`),
    );

  const tabs = [
    {
      id: "home",
      href: "/",
      label: t("home"),
      icon: Home,
      active: pathname === "/",
    },
    {
      id: "journey",
      href: "/zoom",
      label: t("journeyTab"),
      icon: zoomTool?.icon ?? Compass,
      active: isZoomRoute,
    },
    {
      id: "tools",
      href: "/tools",
      label: t("models"),
      icon: Compass,
      active: pathname === "/tools" || pathname.startsWith("/tools/") || isToolRoute,
    },
    {
      id: "articles",
      href: "/articles",
      label: t("articles"),
      icon: BookOpen,
      active: pathname === "/articles" || pathname.startsWith("/articles/"),
    },
    {
      id: "search",
      href: "/search",
      label: t("search"),
      icon: Search,
      active: pathname === "/search" || pathname.startsWith("/search/"),
    },
  ] as const;

  return (
    <>
      {/* Khoảng đệm trong luồng: cao đúng bằng thanh tab (46px) cộng
          vùng an toàn dưới đáy máy, để cuối footer không bị thanh che. */}
      <div
        aria-hidden
        className={cn(
          "lg:hidden",
          /* MOB-09: nằm ngang trong công cụ immersive thì tab bar rút
             đi — chrome 120/390px (31%) nuốt sân khấu; header vẫn còn
             để điều hướng. */
          (isToolRoute || isZoomRoute) && "short-screen:hidden",
        )}
        style={{ height: "calc(46px + env(safe-area-inset-bottom))" }}
      />
      <nav
        aria-label={t("bottomNav")}
        className={cn(
          "fixed inset-x-0 bottom-0 z-tab-bar border-t border-border bg-background/90 backdrop-blur-glass-xl lg:hidden",
          (isToolRoute || isZoomRoute) && "short-screen:hidden",
        )}
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="grid grid-cols-5">
          {tabs.map((tab) => (
            <Link
              key={tab.id}
              href={tab.href}
              aria-current={tab.active ? "page" : undefined}
              className={cn(
                /* Cỡ px CỐ ĐỊNH, không rem (Linh chụp máy thật
                   2026-12-21): máy đặt phóng chữ hệ thống lớn khiến
                   mọi cỡ rem phình theo — thanh cao vọt, nhãn 5 tab
                   bị ellipsis cắt cụt ("Trang ...", "Hành tr...").
                   Thanh điều hướng là chrome ứng dụng: icon 22px,
                   chữ 11px tự co theo ô, cao 46px bất kể phóng
                   chữ (Linh 21:39: vẫn to, chữ dính tràn mép).
                   Vùng chạm 46px cao × ~78px rộng,
                   trên sàn 44px. */
                "flex h-[46px] min-h-[46px] min-w-0 flex-col items-center justify-center gap-[2px] overflow-hidden px-[1px] py-[3px] text-chrome leading-[16px] transition-colors",
                tab.active
                  ? "font-bold text-primary-strong"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <tab.icon className="size-[18px] shrink-0" aria-hidden />
              <FitTabLabel label={tab.label} />
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
