import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Khung tải series (DS-06/IA-15): skeleton khớp hình trang lộ trình —
 * tiêu đề + lưới thẻ series (danh sách) / bìa + lộ trình (chi tiết
 * dùng chung khung này qua segment).
 */
export default async function SeriesLoading() {
  const t = await getTranslations("common");
  return (
    <div className="container-page page-pad" role="status" aria-busy="true">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-3 h-10 w-72 max-w-full" />
        <Skeleton className="mt-3 h-5 w-[36rem] max-w-full" />
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="overflow-hidden rounded-2xl border">
              <Skeleton className="h-36 rounded-none" />
              <div className="space-y-3 p-5">
                <Skeleton className="h-6 w-3/5" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
