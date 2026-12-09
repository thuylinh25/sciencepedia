import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Thanh trượt DÙNG CHUNG (kiểm toán UX di động 2026-12-09, §14F ADD #6 —
 * Medium #4), bọc đúng một `<input type="range">` gốc để giữ nguyên
 * hành vi/phím/đọc màn hình của từng trang:
 *
 * - Núm kéo nhìn thấy được ≥24px và rãnh 4px: CSS `.ui-slider` ở
 *   globals.css (cả WebKit lẫn Firefox); màu núm lấy từ `accent-*`
 *   mà trang gọi đã đặt (AccentColor) nên giọng màu từng trang giữ nguyên.
 * - Hộp chạm ≥44px dưới `lg`: luật toàn cục `input[type="range"]` ở
 *   globals.css áp cho mọi thanh trượt, gồm cả component này.
 * - Nhãn: trang gọi giữ cách cũ — `<label htmlFor>` cạnh bên hoặc
 *   `aria-label` trên chính input (truyền qua props như trước).
 *
 * Lớp trang trí riêng của trang (w-*, flex-1, accent-*, thứ tự flex…)
 * vẫn truyền qua `className` như khi dùng input trần.
 */
function Slider({
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type">) {
  return (
    <input
      type="range"
      data-slot="slider"
      className={cn("ui-slider cursor-pointer", className)}
      {...props}
    />
  );
}

export { Slider };
