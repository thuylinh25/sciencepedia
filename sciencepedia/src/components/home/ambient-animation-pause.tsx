"use client";

import { useEffect } from "react";

/**
 * PERF-12 (kiểm toán UX 2026-12-15): tạm dừng animation ambient vô hạn
 * của trang chủ khi phần tử mang nó đã cuộn khỏi màn hình.
 *
 * Phạm vi cố ý hẹp: chỉ `.starfield` (nhấp nháy sao ở hero). Lớp
 * `.home-ambient` là `position: fixed` phủ toàn trang nên không bao
 * giờ "ngoài màn hình" — tinh vân trôi của nó là thiết kế nền cho cả
 * trang, giữ nguyên. Component chỉ gắn ở trang chủ, không vào layout
 * chung để các route khác không trả thêm JS.
 *
 * Không đổi hình thức: khi hero còn trong viewport, không thuộc tính
 * nào được gắn; cuộn qua rồi cuộn lại, nhịp nhấp nháy tiếp tục.
 * `prefers-reduced-motion` đã được khối CSS toàn cục trong
 * globals.css xử lý riêng, không lặp lại ở đây.
 */
export function shouldPauseAmbient(isIntersecting: boolean): boolean {
  return !isIntersecting;
}

export function AmbientAnimationPause() {
  useEffect(() => {
    const targets = document.querySelectorAll<HTMLElement>(".starfield");
    if (targets.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          if (shouldPauseAmbient(entry.isIntersecting)) {
            el.dataset.ambientPaused = "true";
          } else {
            delete el.dataset.ambientPaused;
          }
        }
      },
      // Đệm một màn hình: chỉ dừng khi hero đã xa hẳn, tránh bật/tắt
      // liên tục ở mép viewport khi cuộn chậm.
      { rootMargin: "100% 0px" },
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return null;
}
