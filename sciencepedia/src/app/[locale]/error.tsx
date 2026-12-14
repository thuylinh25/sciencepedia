"use client";

import { RouteError } from "@/components/route-error";

/**
 * Boundary gốc của locale. Thân dùng chung ở `components/route-error.tsx`
 * (audit P2-6) — admin và các công cụ nặng có boundary riêng cùng thân,
 * thêm lối thoát theo ngữ cảnh.
 */
export default function ErrorBoundary(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteError {...props} />;
}
