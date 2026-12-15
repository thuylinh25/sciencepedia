"use client";

import { useEffect, useRef } from "react";

/**
 * Thanh tiến độ đọc mảnh ở đỉnh trang.
 *
 * Trước đây dùng framer-motion (`useScroll` + `useSpring`), kéo cả
 * thư viện vào bundle trang bài viết — trang đọc thuần — cho một
 * thanh scaleX (PERF-02). Nay nghe scroll + rAF và nội suy dần về
 * tiến độ thật để giữ cảm giác lò xo mềm của bản cũ; ghi thẳng
 * `transform` lên DOM nên không re-render React khi cuộn.
 */
export function ReadingProgress() {
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    let current = 0;
    let raf = 0;
    let running = false;

    const target = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    };

    const tick = () => {
      const goal = target();
      current += (goal - current) * 0.18;
      if (Math.abs(goal - current) < 0.001) current = goal;
      bar.style.transform = `scaleX(${current})`;
      if (current !== goal) {
        raf = window.requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const onScroll = () => {
      if (!running) {
        running = true;
        raf = window.requestAnimationFrame(tick);
      }
    };

    current = target();
    bar.style.transform = `scaleX(${current})`;
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      ref={barRef}
      aria-hidden
      style={{ transform: "scaleX(0)" }}
      className="fixed inset-x-0 top-0 z-progress h-0.5 origin-left bg-accent"
    />
  );
}
