"use client";

import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { SITE_TOOLS } from "@/lib/site-tools";
import { cn } from "@/lib/utils";

/**
 * Breadcrumb gọn cho trang mô hình/công cụ (Linh 2026-12-22: "có nên
 * thêm breadcrumb để quay lại?"): Trang chủ / Công cụ / tên trang,
 * hai bậc đầu bấm quay lại được.
 *
 * Tên trang lấy từ registry `SITE_TOOLS` + khoá `nav.*` — cùng nhãn
 * menu Công cụ đang hiện, không chép tay tên riêng ở từng trang.
 *
 * Ba khuôn theo chỗ đứng, không phát minh vị trí mới:
 * - `chip`: dòng nhỏ nằm trong chip tiêu đề góc sân khấu (Hệ Mặt
 *   Trời, Ngân Hà, Vũ trụ, bản đồ bầu trời, thu phóng) — không thêm
 *   lớp phủ nào che mô hình, chip chỉ cao thêm một dòng chữ.
 * - `overlay`: viên kính nổi góc sân khấu cho trang không có chip
 *   tiêu đề (bầu trời đêm).
 * - `inline`: dòng chữ trong luồng đọc đầu trang thường (Khí hậu,
 *   bảng tuần hoàn…), chữ theo nền trang.
 *
 * Trang mô hình Thế giới vi mô không dùng component này: vỏ xem mô
 * hình đã có link "← Thế giới vi mô" trong chip tiêu đề của nó.
 */
export function ToolBreadcrumb({
  href,
  variant = "inline",
  className,
}: {
  /** Đường dẫn công cụ trong registry, ví dụ "/milky-way". */
  href: string;
  variant?: "chip" | "overlay" | "inline";
  className?: string;
}) {
  const tNav = useTranslations("nav");
  const tCommon = useTranslations("common");
  const tool = SITE_TOOLS.find((item) => item.href === href);
  if (!tool) return null;

  const dark = variant !== "inline";
  const linkClass = cn(
    "-my-3 inline-flex min-h-11 items-center rounded-sm py-3 transition-colors",
    dark
      ? "text-white/70 hover:text-white"
      : "text-muted-foreground hover:text-foreground",
  );

  return (
    <nav
      aria-label={tCommon("breadcrumb")}
      className={cn(
        variant === "overlay" &&
          "rounded-full border border-white/15 bg-black/55 px-3 backdrop-blur-glass-md",
        className,
      )}
    >
      <ol
        className={cn(
          "flex flex-nowrap items-center gap-x-1 text-xs whitespace-nowrap",
          dark ? "text-white/70" : "text-muted-foreground",
        )}
      >
        <li className="flex items-center">
          <Link href="/" className={linkClass}>
            {tNav("home")}
          </Link>
        </li>
        <li className="flex items-center gap-x-1">
          <ChevronRight
            className={cn(
              "size-3.5 shrink-0",
              dark ? "text-white/70 opacity-60" : "text-muted-foreground opacity-60",
            )}
            aria-hidden
          />
          <Link href="/tools" className={linkClass}>
            {tNav("models")}
          </Link>
        </li>
        <li className="flex min-w-0 items-center gap-x-1">
          <ChevronRight
            className={cn(
              "size-3.5 shrink-0",
              dark ? "text-white/70 opacity-60" : "text-muted-foreground opacity-60",
            )}
            aria-hidden
          />
          <span
            aria-current="page"
            className={cn(
              "max-w-[11rem] truncate font-medium sm:max-w-[16rem]",
              dark ? "text-white" : "text-foreground",
            )}
          >
            {tNav(tool.navKey)}
          </span>
        </li>
      </ol>
    </nav>
  );
}
