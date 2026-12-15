import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import type { ArticleMatchSpec } from "@/lib/related-articles";
import { getRelatedArticlesForModel } from "@/server/queries";

/**
 * Khối "Đọc thêm" dùng chung cho trang mô hình vi mô và trang công cụ
 * (kiểm toán kiến trúc 2026-12-14, P2-4).
 *
 * Triết lý khớp-thật-mới-hiện: chỉ render khi `articleMatch` của mô
 * hình/công cụ khớp được bài đã xuất bản đủ điểm (`pickRelated`).
 * Không bài khớp = không khối, không danh sách dự phòng chung chung.
 * Trước đây khối này chỉ nằm ở trang mô hình vi mô; cụm hoá học và
 * earth-climate khai điều kiện khớp ở `TOOL_ARTICLE_MATCH` cho chiều
 * ngược (bài → công cụ) nhưng trang công cụ không dẫn về bài nào.
 */
export async function FurtherReading({
  spec,
  locale,
}: {
  spec: ArticleMatchSpec | undefined;
  locale: string;
}) {
  if (!spec) return null;
  const related = await getRelatedArticlesForModel(spec);
  if (related.length === 0) return null;

  const t = await getTranslations("microWorld");

  return (
    <section className="mt-10">
      <h2 className="font-display text-2xl font-bold tracking-tight">
        {t("furtherReading")}
      </h2>
      <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {related.map((article) => (
          <li key={article.slug}>
            <Link
              href={`/articles/${article.slug}`}
              className="group block h-full rounded-2xl border bg-card p-4 transition-colors hover:bg-muted/50"
            >
              <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {locale === "en"
                  ? article.categoryNameEn
                  : article.categoryName}
              </span>
              <span className="mt-1.5 block font-medium group-hover:underline">
                {locale === "en"
                  ? (article.titleEn ?? article.title)
                  : article.title}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
