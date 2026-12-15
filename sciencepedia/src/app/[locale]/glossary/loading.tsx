import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Khung tải từ điển thuật ngữ (IA-15): tiêu đề + ô tìm + hàng chữ cái +
 * danh sách thuật ngữ dạng dòng — khác hẳn lưới thẻ của khung gốc.
 */
export default async function GlossaryLoading() {
  const t = await getTranslations("common");
  return (
    <div className="container-page page-pad" role="status" aria-busy="true">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-3 h-10 w-72 max-w-full" />
        <Skeleton className="mt-3 h-5 w-[34rem] max-w-full" />
        <Skeleton className="mt-8 h-12 w-full max-w-xl rounded-full" />
        <div className="mt-6 flex flex-wrap gap-2">
          {Array.from({ length: 10 }).map((_, index) => (
            <Skeleton key={index} className="size-11 rounded-full" />
          ))}
        </div>
        <div className="mt-8 space-y-3">
          {Array.from({ length: 8 }).map((_, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-4 rounded-2xl border p-5"
            >
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-5 w-48 max-w-full" />
                <Skeleton className="h-4 w-4/5" />
              </div>
              <Skeleton className="h-5 w-16 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
