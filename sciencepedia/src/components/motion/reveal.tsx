"use client";

import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

/**
 * Hiện dần khi cuộn tới — CSS transition + IntersectionObserver,
 * không framer-motion (PERF-02, kiểm toán UX 2026-12-15).
 *
 * Trước đây file này import framer-motion, kéo thư viện vào bundle
 * của trang chủ/danh mục/lưới bài viết chỉ để chạy một hiệu ứng
 * mờ-trượt mà CSS làm được — cùng lý do hero đã bỏ framer-motion
 * 2026-12-09. Hành vi giữ nguyên: lệch 28px theo hướng, 0,6s,
 * easing [0.22, 1, 0.36, 1], kích hoạt khi phần tử vào trong
 * viewport trừ lề 80px (nhóm stagger: 60px, lệch nhau 80ms),
 * tôn trọng `prefers-reduced-motion`.
 *
 * Lưới an toàn giữ nguyên như bản framer: HTML dựng sẵn mang
 * `opacity: 0`, và có môi trường IntersectionObserver không bao giờ
 * chạy (WebView trong ứng dụng, mount lúc tài liệu đang ẩn) — quá
 * 600ms không thấy observer báo thì hiện ra bất kể. Không có JS
 * thì rule `noscript` ở layout trả opacity về 1.
 */

type Direction = "up" | "down" | "left" | "right" | "none";

const OFFSET: Record<Direction, string> = {
  up: "translateY(28px)",
  down: "translateY(-28px)",
  left: "translateX(28px)",
  right: "translateX(-28px)",
  none: "none",
};

const EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/**
 * true khi phần tử đã vào viewport (theo `rootMargin`), hoặc khi
 * lưới an toàn 600ms hết hạn — xem chú thích đầu file.
 */
function useInView<T extends HTMLElement>(rootMargin: string, once: boolean) {
  const ref = useRef<T | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }
    const fallback = window.setTimeout(() => setShown(true), 600);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShown(true);
            if (once) observer.disconnect();
          } else if (!once) {
            setShown(false);
          }
        }
      },
      { rootMargin },
    );
    observer.observe(node);
    return () => {
      window.clearTimeout(fallback);
      observer.disconnect();
    };
  }, [rootMargin, once]);

  return { ref, shown };
}

function revealStyle(
  shown: boolean,
  reduced: boolean,
  transform: string,
  duration: number,
  delay: number,
): CSSProperties {
  if (reduced) return { opacity: 1, transform: "none" };
  return {
    opacity: shown ? 1 : 0,
    transform: shown ? "none" : transform,
    transition: `opacity ${duration}s ${EASING} ${delay}s, transform ${duration}s ${EASING} ${delay}s`,
  };
}

/**
 * Hiện dần khi cuộn tới. Tự tắt chuyển động nếu người dùng bật
 * "giảm chuyển động" ở cấp hệ điều hành.
 */
export function Reveal({
  children,
  className,
  direction = "up",
  delay = 0,
  duration = 0.6,
  once = true,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  direction?: Direction;
  delay?: number;
  duration?: number;
  once?: boolean;
  as?: "div" | "section" | "li" | "article" | "header";
}) {
  const reduced = usePrefersReducedMotion();
  const { ref, shown } = useInView<HTMLElement>("-80px", once);
  const Component = as;

  return (
    <Component
      ref={ref as never}
      className={cn(className)}
      style={revealStyle(shown, reduced, OFFSET[direction], duration, delay)}
    >
      {children}
    </Component>
  );
}

const StaggerContext = createContext<{ shown: boolean; reduced: boolean }>({
  shown: true,
  reduced: false,
});

/** Bọc một danh sách để các phần tử con hiện lần lượt. */
export function StaggerGroup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const { ref, shown } = useInView<HTMLDivElement>("-60px", true);

  return (
    <StaggerContext.Provider value={{ shown, reduced }}>
      <div ref={ref} className={cn(className)}>
        {Children.map(children, (child, index) =>
          isValidElement(child)
            ? cloneElement(child as ReactElement<{ staggerIndex?: number }>, {
                staggerIndex: index,
              })
            : child,
        )}
      </div>
    </StaggerContext.Provider>
  );
}

export function StaggerItem({
  children,
  className,
  staggerIndex = 0,
}: {
  children: ReactNode;
  className?: string;
  /** Do StaggerGroup gán theo thứ tự — trang gọi không truyền. */
  staggerIndex?: number;
}) {
  const { shown, reduced } = useContext(StaggerContext);
  return (
    <div
      className={cn(className)}
      style={revealStyle(
        shown,
        reduced,
        "translateY(24px)",
        0.55,
        0.05 + staggerIndex * 0.08,
      )}
    >
      {children}
    </div>
  );
}
