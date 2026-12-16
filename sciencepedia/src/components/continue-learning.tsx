"use client";

/**
 * Khối "Đang học dở" (IA-04, kiểm toán UX 2026-12-15): tổng hợp hai kho
 * tiến độ localStorage sẵn có — đọc series (`series-progress`) và mô
 * hình vi mô đã khám phá (`visited-models`) — ở /profile và đầu
 * /series. Trước đây hai kho nằm trong silo, không bề mặt nào tổng hợp.
 *
 * Chỉ hiển thị trạng thái đã đọc/đã khám phá: không điểm, không chuỗi
 * ngày, không quiz. Chưa đồng bộ tài khoản — dòng chú thích nói rõ
 * tiến độ chỉ lưu trên trình duyệt này và mở bài tính là đã đọc
 * (CONT-05).
 */

import { useEffect, useLayoutEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, Bookmark, Compass } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { loadReadSlugs, seriesProgressState } from "@/lib/series-progress";
import { cn } from "@/lib/utils";
import { loadVisitedModels } from "@/lib/visited-models";
import { Card } from "@/components/ui/card";

/* Trước khung vẽ đầu sau hydrate (DELTA-B2): panel không nhấp nháy
   hiện rồi biến mất với người chưa có tiến độ. */
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export type ContinueSeriesData = {
  slug: string;
  title: string;
  articleSlugs: string[];
};

export function ContinueLearning({
  series,
  microTotal,
  showSaved = false,
  hideWhenEmpty = false,
  className,
}: {
  series: ContinueSeriesData[];
  microTotal: number;
  /** IA-07: lối vào Đã lưu ngay trong khối tiến độ ở /profile. */
  showSaved?: boolean;
  hideWhenEmpty?: boolean;
  className?: string;
}) {
  const t = useTranslations("common");
  const tAuth = useTranslations("auth");
  const [read, setRead] = useState<ReadonlySet<string>>(new Set());
  const [visited, setVisited] = useState(0);
  const [ready, setReady] = useState(false);

  useIsomorphicLayoutEffect(() => {
    setRead(loadReadSlugs(window.localStorage));
    setVisited(loadVisitedModels().length);
    setReady(true);
  }, []);

  const inProgress = series
    .map((item) => ({
      ...item,
      ...seriesProgressState(read, item.articleSlugs),
    }))
    .filter((item) => item.status === "in-progress");

  const hasProgress = inProgress.length > 0 || visited > 0;
  /* DELTA-B2: khi hideWhenEmpty, chưa biết tiến độ (SSR/khung đầu) thì
     KHÔNG dựng panel — trước đây panel hiện trong HTML đầu rồi biến mất
     sau hydrate, đẩy lưới thẻ xuống rồi kéo lên. */
  if (hideWhenEmpty && (!ready || !hasProgress)) return null;

  return (
    <Card variant="panel" className={cn("gap-4 p-5 sm:p-6", className)}>
      <h2 className="font-display text-xl font-bold tracking-tight">
        {t("continueLearning")}
      </h2>

      {ready && !hasProgress && (
        <p className="text-sm text-muted-foreground">
          {t("noProgressYet")}{" "}
          <Link
            href="/series"
            className="font-medium text-primary-strong hover:underline"
          >
            {t("browseSeries")}
          </Link>
        </p>
      )}

      {inProgress.length > 0 && (
        <ul className="space-y-3">
          {inProgress.map((item) => (
            <li
              key={item.slug}
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <Link
                  href={`/series/${item.slug}`}
                  className="font-semibold hover:underline"
                >
                  {item.title}
                </Link>
                <p className="text-sm text-muted-foreground">
                  {t("seriesProgress", {
                    read: item.readCount,
                    total: item.total,
                  })}
                </p>
              </div>
              {item.next && (
                <Link
                  href={`/articles/${item.next.slug}`}
                  className="inline-flex min-h-11 items-center gap-1 font-bold text-accent hover:underline"
                >
                  {t("continueAtArticle", { position: item.next.position })}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}

      {visited > 0 && (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <Compass className="size-4 text-accent" aria-hidden />
          {t("exploredModels", { count: visited, total: microTotal })}
          <Link
            href="/micro-world"
            className="inline-flex min-h-11 items-center font-medium text-primary-strong hover:underline"
          >
            {t("exploreMicroWorld")}
          </Link>
        </p>
      )}

      {showSaved && (
        <p>
          <Link
            href="/bookmarks"
            className="inline-flex min-h-11 items-center gap-2 font-medium text-primary-strong hover:underline"
          >
            <Bookmark className="size-4" aria-hidden />
            {tAuth("myBookmarks")}
          </Link>
        </p>
      )}

      <p className="text-xs leading-relaxed text-muted-foreground">
        {t("continueLearningNote")}
      </p>
    </Card>
  );
}
