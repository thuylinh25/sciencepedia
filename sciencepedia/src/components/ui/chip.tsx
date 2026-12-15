import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Chip chọn phần / chọn mục DÙNG CHUNG (kiểm toán UX di động 2026-12-09,
 * §5 + §14F MERGE #3 — Medium #4). Trước đây chip bào quan của
 * animal-cell và chip phần của cell-type là hai bản chép tay lệch đặc tả
 * (một bản 40px, một bản ~28–30px); nay MỘT đặc tả duy nhất cho mọi hàng
 * chip chọn-trạng-thái:
 *
 * - Cao tối thiểu 44px dưới `lg` (sàn chạm H-1, khớp ui/button);
 *   từ `lg` trở về mật độ desktop cũ (py-1.5, ~30px).
 * - Chọn / chưa chọn qua prop `selected` (tự kèm `aria-pressed`):
 *   đã chọn = nền foreground đặc, chữ background, mất viền; chưa chọn =
 *   nền background/60, viền mặc định, hover đậm viền.
 * - Hàng chip cuộn ngang: trang gọi tự bọc hàng bằng container có mask
 *   mờ mép phải (mẫu của organelle-panel) — chip không tự quản hàng.
 *
 * Trang có giọng màu thật khác (vd chip mốc giờ của night-sky trên nền
 * trời tối) truyền đè qua `className`; tw-merge giữ lớp sau thắng.
 */
function Chip({
  selected = false,
  tone = "default",
  className,
  type = "button",
  ...props
}: React.ComponentProps<"button"> & {
  /** Đang được chọn — kéo theo cả kiểu đã-chọn lẫn `aria-pressed`. */
  selected?: boolean;
  /**
   * `stage`: chip trên sân khấu tối của công cụ (DS-02) — viền/nền
   * trắng mờ, đã chọn = vàng sân khấu. Giá trị bằng đúng màu chip
   * tự chế ở night-sky/reaction-lab đang mang.
   */
  tone?: "default" | "stage";
}) {
  return (
    <button
      type={type}
      data-slot="chip"
      data-selected={selected || undefined}
      aria-pressed={selected}
      className={cn(
        "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all max-lg:min-h-11 disabled:pointer-events-none disabled:opacity-50",
        tone === "stage"
          ? selected
            ? "border-stage-accent bg-stage-accent/15 text-white"
            : "border-stage-accent/50 bg-stage-accent/10 text-white hover:bg-stage-accent/15"
          : selected
            ? "border-transparent bg-foreground text-background hover:border-foreground/40"
            : "bg-background/60 hover:border-foreground/40",
        className,
      )}
      {...props}
    />
  );
}

export { Chip };
