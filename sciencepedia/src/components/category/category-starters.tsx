import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { ArticleCard } from "@/server/queries";
import { plainSummary } from "@/lib/utils";

/**
 * Khối "Bắt đầu từ đây" trên trang lĩnh vực (audit P2-1).
 *
 * Trang lĩnh vực trước đây mở thẳng bằng lưới bài mới nhất: người mới
 * vào một lĩnh vực không biết đọc bài nào trước. Khối này là lối vào
 * có thứ tự — hàng đánh số, không phải một lưới thẻ nữa (lưới thẻ đã
 * ở ngay dưới; hai lưới giống nhau chồng nhau là đúng lỗi trang chủ
 * vừa gỡ ở cùng đợt P2-1).
 *
 * Dữ liệu do `getCategoryStarters` chọn (featured trước, popular lấp);
 * component chỉ trình bày. Mỗi hàng là một liên kết cao tối thiểu
 * 44px ở mọi bề rộng (sàn chạm), tiêu đề + tóm tắt một dòng + thời
 * gian đọc để người mới ước lượng được cam kết trước khi bấm.
 */
export async function CategoryStarters({
  articles,
  locale,
}: {
  articles: ArticleCard[];
  locale: Locale;
}) {
  const t = await getTranslations("category");
  const tArticle = await getTranslations("article");

  return (
    <section aria-labelledby="start-here" className="mb-14">
      <h2
        id="start-here"
        className="font-display text-2xl font-bold tracking-tight"
      >
        {t("startHere")}
      </h2>
      <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        {t("startHereSubtitle")}
      </p>

      <ol className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {articles.map((article, index) => {
          const title =
            locale === "en" ? (article.titleEn ?? article.title) : article.title;
          const summary = plainSummary(
            locale === "en"
              ? (article.summaryEn ?? article.summary)
              : article.summary,
          );

          return (
            <li key={article.id}>
              <Link
                href={`/articles/${article.slug}`}
                className="group flex min-h-11 items-start gap-3.5 rounded-2xl border bg-card p-4 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
              >
                <span
                  aria-hidden
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 font-display text-sm font-bold text-primary"
                >
                  {index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block font-display leading-snug font-bold text-balance group-hover:underline group-hover:underline-offset-4">
                    {title}
                  </span>
                  {summary && (
                    <span className="mt-1 line-clamp-2 block text-sm leading-relaxed text-muted-foreground">
                      {summary}
                    </span>
                  )}
                  <span className="mt-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    {tArticle("readingTime", {
                      minutes: article.readingTime,
                    })}
                    <ArrowRight
                      aria-hidden
                      className="size-3.5 text-primary transition-transform group-hover:translate-x-0.5"
                    />
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
