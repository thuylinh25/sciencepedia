import { Loader2 } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";

/**
 * Trạng thái tải cấp route dùng chung (audit P2-6).
 *
 * Trước đây chỉ có một `loading.tsx` ở gốc locale — khung thẻ bài viết.
 * Mở một công cụ nặng, người dùng thấy khung thẻ bài rồi sân khấu tối
 * bật lên thay chỗ: nhấp nháy bố cục và không nói được "đang tải mô
 * hình". Hai thân dưới đây là hai hình dạng thật của site:
 *
 *  - `StageLoading`: sân khấu tối tràn viền của công cụ nặng, cùng
 *    công thức chiều cao với sân khấu thật (trừ header + tab bar dưới
 *    lg) để khi cảnh tới, không có gì nhảy vị trí.
 *  - `AdminLoading`: khung bảng quản trị (tiêu đề + hàng bảng).
 *
 * Cả hai đều có nhãn đọc được bằng trình đọc màn hình (`role="status"`)
 * — skeleton thuần trang trí thì người dùng khiếm thị chỉ nghe im lặng.
 */

/**
 * DELTA-A6: nhãn tải song ngữ tĩnh, KHÔNG qua next-intl server.
 * `loading.tsx` không nhận params nên không biết locale; gọi
 * `getTranslations()` không locale buộc next-intl đọc header
 * `x-next-intl-locale` qua `headers()` — dynamic API đó kéo MỌI
 * trang dưới segment xuống render động, HTML `private, no-store`,
 * mất prerender/ISR (đo 2026-12-16 cả hai host; build với
 * `dynamic = "error"` xác nhận route dùng `headers`). Nhãn song ngữ
 * cho trình đọc màn hình là đánh đổi đúng ở khung tải thoáng qua.
 */
export const LOADING_LABEL = "Đang tải… / Loading…";
export const TOOL_LOADING_LABEL =
  "Đang tải mô hình tương tác… / Loading the interactive model…";

export function StageLoading() {

  return (
    <div
      role="status"
      aria-label={TOOL_LOADING_LABEL}
      className="grid h-[calc(100dvh-4rem-3.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-h-[30rem] w-full place-items-center bg-stage-void text-stage-fg lg:h-[calc(100dvh-5rem-env(safe-area-inset-top))]"
    >
      <div className="flex flex-col items-center gap-3">
        <Loader2 aria-hidden className="size-6 animate-spin text-white/70" />
        <p className="text-sm text-white/70">{TOOL_LOADING_LABEL}</p>
      </div>
    </div>
  );
}

export function AdminLoading() {

  return (
    <div role="status" aria-label={LOADING_LABEL}>
      <Skeleton className="h-9 w-64" />
      <Skeleton className="mt-3 h-5 w-96 max-w-full" />
      <div className="mt-8 space-y-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
