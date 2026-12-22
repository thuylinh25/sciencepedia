"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Một nhóm liên kết của footer: accordion dưới `lg`, cột tĩnh từ `lg`.
 *
 * ## Vì sao là Client Component
 *
 * `SiteFooter` là Server Component (nó truy vấn danh mục + số liệu ở
 * server). Phần tử duy nhất trong footer cần trạng thái là nút gập/mở này,
 * nên đúng nút đó tách ra đây, nhận tiêu đề đã dịch và danh sách liên kết
 * đã dựng sẵn qua `children` — cùng mẫu `FooterSlot` đã dùng cho việc ẩn
 * footer ở route xác thực.
 *
 * ## Hành vi theo bề ngang
 *
 * - Dưới `lg`: tiêu đề là một NÚT cao 44px (sàn chạm), bấm để mở/đóng
 *   panel ngay dưới nó. Mặc định đóng: footer trên điện thoại là phần cuối
 *   của trang, bốn nhóm mở sẵn cộng lại dài hơn cả khối thương hiệu phía
 *   trên — người đọc cần CTA và email ngay, còn liên kết sâu thì mở theo
 *   nhu cầu. Mọi đích trong các nhóm này đều tới được bằng đường khác
 *   không cần JS (tab bar dưới đáy, ngăn kéo header, trang `/tools`).
 * - Từ `lg`: nút bị ẩn, panel luôn hiện (`max-lg:hidden` chỉ áp khi đang
 *   đóng, nên ở desktop trạng thái `open` không có tác dụng gì) — desktop
 *   giữ nguyên cột tĩnh như mọi footer trước giờ.
 */
export function FooterNavGroup({
  title,
  icon,
  children,
  className,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    // DELTA-C14: không bọc mỗi nhóm trong <nav aria-label> nữa — năm
    // landmark điều hướng trùng tên với chính <h2> bên trong khiến
    // trình đọc màn hình liệt kê mỗi nhóm hai lần. Tiêu đề <h2> đã là
    // mốc điều hướng đủ cho footer; landmark <footer> bao ngoài.
    <div className={cn("min-w-0 lg:col-span-2", className)}>
      <h2 className="text-[14px] leading-[20px] font-semibold text-foreground/80">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex min-h-[44px] w-full min-w-0 items-center gap-2 lg:hidden"
        >
          {icon}
          <span className="min-w-0 break-words">{title}</span>
          <ChevronDown
            aria-hidden
            className={cn(
              "ml-auto size-4 shrink-0 transition-transform",
              open && "rotate-180",
            )}
          />
        </button>
        <span className="hidden items-center gap-2 lg:flex">
          {icon}
          <span className="min-w-0 break-words">{title}</span>
        </span>
      </h2>
      <div id={panelId} className={cn(!open && "max-lg:hidden")}>
        {children}
      </div>
    </div>
  );
}
