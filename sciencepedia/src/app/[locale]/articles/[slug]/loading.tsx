import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Khung tải bài viết (DS-06/IA-15): skeleton khớp hình trang bài —
 * breadcrumb, tiêu đề, dòng meta, ảnh bìa, cột chữ measure-prose —
 * thay cho skeleton lưới thẻ của khung gốc.
 */
export default async function ArticleLoading() {
  const t = await getTranslations("common");
  return (
    <div className="container-page page-pad" role="status" aria-busy="true">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden className="mx-auto max-w-3xl">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-6 h-10 w-full" />
        <Skeleton className="mt-3 h-10 w-3/4" />
        <Skeleton className="mt-5 h-4 w-56" />
        <Skeleton className="mt-8 aspect-[16/9] w-full rounded-2xl" />
        <div className="mx-auto mt-10 max-w-(--measure-prose) space-y-3">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton
              key={index}
              className={index % 4 === 3 ? "h-4 w-2/3" : "h-4 w-full"}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
