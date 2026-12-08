"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function getSnapshot() {
  return window.matchMedia(QUERY).matches;
}

function getServerSnapshot() {
  return false;
}

/**
 * Hook dùng chung cho `prefers-reduced-motion` (kiểm toán H6): mọi công
 * cụ 3D dùng hook này để tắt tự xoay/tự chạy khi người dùng yêu cầu giảm
 * chuyển động, thay cho mỗi nơi tự gọi matchMedia một kiểu. Trả về false
 * khi render phía server (không có cửa sổ), cập nhật ngay khi người dùng
 * đổi tuỳ chọn hệ thống.
 */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
