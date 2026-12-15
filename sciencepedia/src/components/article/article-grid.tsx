import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { FileQuestion } from "lucide-react";

import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { ArticleCard as ArticleCardData } from "@/server/queries";
import { ArticleCard } from "@/components/article/article-card";
import { EmptyState } from "@/components/empty-state";
import { StaggerGroup, StaggerItem } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";

export async function ArticleGrid({
  articles,
  locale,
  columns = 3,
  className,
  empty,
  headingLevel,
  showViews,
  priorityCount = 0,
}: {
  articles: ArticleCardData[];
  locale: Locale;
  columns?: 2 | 3 | 4;
  className?: string;
  /** Thay khối rỗng mặc định khi lý do rỗng khác nhau (ví dụ: chưa lưu bài nào). */
  empty?: ReactNode;
  /** Truyền 2 khi lưới nằm ngay dưới h1 của trang — xem `ArticleCard`. */
  headingLevel?: 2 | 3;
  /** Xem `ArticleCard`. */
  showViews?: boolean;
  /**
   * Số thẻ đầu được `priority` (eager + fetchPriority high + preload).
   * Mặc định 0: lưới này thường nằm cuối trang (bài liên quan) nên ảnh
   * của nó không phải LCP — trước đây cứng `index < 3` khiến trang bài
   * có 4 ảnh eager/high tranh băng thông với ảnh bìa (PERF-03). Trang
   * danh sách mà lưới là nội dung chính truyền 1 (chỉ thẻ đầu thật sự
   * trong khung đầu); không bao giờ quá 1 ảnh high mỗi trang.
   */
  priorityCount?: number;
}) {
  const t = await getTranslations("article");

  if (articles.length === 0) {
    if (empty) return <>{empty}</>;

    return (
      <EmptyState
        icon={FileQuestion}
        title={t("empty")}
        description={t("emptyHint")}
      >
        <Link
          href="/articles"
          className="text-sm font-medium text-primary-strong underline-offset-4 hover:underline"
        >
          {t("browseAll")}
        </Link>
      </EmptyState>
    );
  }

  return (
    <StaggerGroup
      className={cn(
        "grid grid-cols-1 gap-6",
        columns === 2 && "sm:grid-cols-2",
        columns === 3 && "sm:grid-cols-2 lg:grid-cols-3",
        columns === 4 && "sm:grid-cols-2 lg:grid-cols-4",
        className,
      )}
    >
      {articles.map((article, index) => (
        <StaggerItem key={article.id} className="h-full">
          <ArticleCard
            article={article}
            locale={locale}
            priority={index < priorityCount}
            headingLevel={headingLevel}
            showViews={showViews}
            className="h-full"
          />
        </StaggerItem>
      ))}
    </StaggerGroup>
  );
}
