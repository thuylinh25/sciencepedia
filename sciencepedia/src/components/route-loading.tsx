import { getTranslations } from "next-intl/server";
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

export async function StageLoading() {
  const t = await getTranslations("common");

  return (
    <div
      role="status"
      aria-label={t("toolLoading")}
      className="grid h-[calc(100dvh-4rem-3.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-h-[30rem] w-full place-items-center bg-[#04060e] text-slate-100 lg:h-[calc(100dvh-5rem-env(safe-area-inset-top))]"
    >
      <div className="flex flex-col items-center gap-3">
        <Loader2 aria-hidden className="size-6 animate-spin text-white/70" />
        <p className="text-sm text-white/70">{t("toolLoading")}</p>
      </div>
    </div>
  );
}

export async function AdminLoading() {
  const t = await getTranslations("common");

  return (
    <div role="status" aria-label={t("loading")}>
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
