"use client";

/**
 * Dải Series gọn trên trang chủ (IA-03 + CONT-06, kiểm toán UX
 * 2026-12-15): trục "học theo lộ trình + đọc tiếp" trước đây vô hình ở
 * bề mặt đông người nhất (chỉ nav desktop/drawer/footer). Bốn series
 * nổi bật dùng chung dữ liệu với footer (`FEATURED_SERIES_SLUGS`),
 * đặt ngay sau lưới Khám phá tương tác. Không thêm tab thứ sáu.
 *
 * Thẻ hiện tiến độ + "Đọc tiếp bài N" nếu đang đọc dở trên trình duyệt
 * này — đây cũng là lối tiếp tục cho người quay lại từ trang chủ.
 * Chuỗi dùng namespace `common` (toàn cục) để không kéo thêm namespace
 * client xuống trang chủ (PERF-01).
 */

import { useEffect, useLayoutEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { loadReadSlugs, seriesProgressState } from "@/lib/series-progress";
import { AssetImage } from "@/components/ui/asset-image";
import { Card } from "@/components/ui/card";

export type SeriesStripData = {
  slug: string;
  title: string;
  description: string;
  coverImage: string;
  articleSlugs: string[];
  articleCountLabel: string;
  startLabel: string;
  readAgainLabel: string;
};

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function SeriesStrip({ series }: { series: SeriesStripData[] }) {
  const t = useTranslations("common");
  const [read, setRead] = useState<ReadonlySet<string>>(new Set());

  useIsomorphicLayoutEffect(() => {
    setRead(loadReadSlugs(window.localStorage));
  }, []);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {series.map((item) => {
        const { total, readCount, next, status } = seriesProgressState(
          read,
          item.articleSlugs,
        );
        return (
          <Card key={item.slug} variant="media" className="h-full bg-card/60">
            <div className="relative h-28 shrink-0 overflow-hidden">
              <AssetImage
                src={item.coverImage}
                alt=""
                sizes="(min-width: 1280px) 300px, (min-width: 640px) 50vw, 100vw"
                className="object-cover"
              />
              <span className="absolute bottom-2.5 left-2.5 rounded-full bg-black/70 px-2.5 py-0.5 text-xs font-bold text-white">
                {item.articleCountLabel}
              </span>
            </div>
            <div className="flex flex-1 flex-col p-4">
              <h3 className="font-display text-lg leading-tight font-bold tracking-tight">
                <Link
                  href={`/series/${item.slug}`}
                  className="after:absolute after:inset-0 hover:underline"
                >
                  {item.title}
                </Link>
              </h3>
              <p className="mt-1.5 line-clamp-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                {item.description}
              </p>
              {readCount > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {t("seriesProgress", { read: readCount, total })}
                </p>
              )}
              <Link
                href={next ? `/articles/${next.slug}` : `/series/${item.slug}`}
                className="relative z-10 mt-2 inline-flex min-h-11 items-center gap-1 font-bold text-accent hover:underline"
              >
                {status === "in-progress" && next
                  ? t("continueAtArticle", { position: next.position })
                  : status === "complete"
                    ? item.readAgainLabel
                    : item.startLabel}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
