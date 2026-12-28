"use client";

import { useEffect, type ReactNode } from "react";
import { SessionProvider } from "next-auth/react";

import { clearFreshParam } from "@/lib/chunk-reload";

/**
 * Giao diện tối là chính thức duy nhất (kiểm toán kiến trúc
 * 2026-12-14, P1-8 — xem `docs/decisions/`): nội dung chủ đạo là ảnh
 * thiên văn và các cảnh WebGL nền vũ trụ, nền sáng làm chúng trôi nổi
 * trên một khung trắng. Không còn ThemeProvider/next-themes; lớp
 * `dark` gắn tĩnh trên <html> ở layout.
 */
export function Providers({ children }: { children: ReactNode }) {
  useEffect(clearFreshParam, []);
  return <SessionProvider>{children}</SessionProvider>;
}
