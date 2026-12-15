import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Nhịp trang dùng chung (DS-04, kiểm toán UX 2026-12-15).
 *
 * Token `--space-section` / `--space-page` / `--measure-prose` đã khai
 * trong globals.css từ lâu nhưng không có lớp component nào bắt dùng,
 * nên mỗi trang tự chọn mt/py riêng. PageShell/Section là lớp đó:
 *
 * - `PageShell`: khung trang danh sách/nội dung — container chuẩn +
 *   đệm dọc `--space-page` (class `page-pad`).
 * - `Section`: khối lớn trong trang — cách khối trước `--space-section`
 *   (class `section-gap`), tuỳ chọn `id` cho neo.
 *
 * Trang đọc bài giữ measure riêng (`--measure-prose` trong
 * `.article-prose`), không qua PageShell.
 */
export function PageShell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("container-page page-pad", className)}>{children}</div>;
}

export function Section({
  children,
  className,
  id,
  ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
  ariaLabel?: string;
}) {
  return (
    <section
      id={id}
      aria-label={ariaLabel}
      className={cn("container-page section-gap", className)}
    >
      {children}
    </section>
  );
}
