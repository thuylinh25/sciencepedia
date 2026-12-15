import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Khung tải gốc (DS-06/A11Y-07): skeleton lưới thẻ cho họ danh sách,
 * kèm `role="status"` + chữ sr-only để trình đọc màn hình biết trang
 * đang tải thay vì nghe im lặng. Họ bài viết/series có khung riêng
 * khớp hình trang đích (articles/[slug]/loading, series/loading).
 */
export default async function Loading() {
  const t = await getTranslations("common");
  return (
    <div className="container-page page-pad" role="status" aria-busy="true">
      <span className="sr-only">{t("loading")}</span>
      <Skeleton className="h-10 w-72 max-w-full" />
      <Skeleton className="mt-3 h-5 w-96 max-w-full" />
      <div
        className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
        aria-hidden
      >
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="overflow-hidden rounded-2xl border">
            <Skeleton className="aspect-[16/10] rounded-none" />
            <div className="space-y-3 p-5">
              <Skeleton className="h-5 w-4/5" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
