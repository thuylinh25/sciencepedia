import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Khung tải danh sách bài viết (IA-15): tiêu đề + hàng chip lọc + lưới
 * thẻ, khớp hình trang /articles. Chi tiết bài có khung riêng ở
 * articles/[slug]/loading (segment gần hơn thắng).
 */
export default async function ArticlesLoading() {
  const t = await getTranslations("common");
  return (
    <div className="container-page page-pad" role="status" aria-busy="true">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-3 h-10 w-64 max-w-full" />
        <Skeleton className="mt-3 h-5 w-[30rem] max-w-full" />
        <div className="mt-8 flex flex-wrap gap-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-11 w-24 rounded-full" />
          ))}
        </div>
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
    </div>
  );
}
