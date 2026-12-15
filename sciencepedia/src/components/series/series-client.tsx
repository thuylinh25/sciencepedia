"use client";

/**
 * Phần tương tác của Series khoa học: tiến độ đọc lưu trên máy
 * (localStorage, xem `lib/series-progress.ts`). Server dựng sẵn nội dung
 * và thứ tự; các component ở đây chỉ phủ thêm trạng thái đã đọc sau khi
 * gắn vào trình duyệt, nên HTML đầu tiên không phụ thuộc localStorage và
 * không lệch hydrate.
 */

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, Check, Clock } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import {
  firstUnread,
  loadReadSlugs,
  markRead,
  readCountIn,
} from "@/lib/series-progress";
import { AssetImage } from "@/components/ui/asset-image";
import { Card } from "@/components/ui/card";
import { ImageCredit } from "@/components/article/image-credit";

function useReadSlugs(): ReadonlySet<string> {
  const [read, setRead] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    setRead(loadReadSlugs(window.localStorage));
  }, []);
  return read;
}

export type SeriesCardData = {
  slug: string;
  title: string;
  description: string;
  coverImage: string;
  articleSlugs: string[];
};

export function SeriesCardGrid({ series }: { series: SeriesCardData[] }) {
  const t = useTranslations("series");
  const read = useReadSlugs();

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {series.map((item, index) => {
        const total = item.articleSlugs.length;
        const readCount = readCountIn(read, item.articleSlugs);
        const next = firstUnread(read, item.articleSlugs);
        return (
          <Card
            key={item.slug}
            variant="media"
            className="h-full bg-card/60 hover:translate-y-0 hover:shadow-none"
          >
            <div className="relative block h-36 shrink-0 overflow-hidden">
              {/* Chỉ thẻ đầu priority: nó là ứng viên LCP của trang danh
                  sách; 10 bìa còn lại lazy (PERF-04 — trước đây cả 11
                  đều lazy, không preload nào). */}
              <AssetImage
                src={item.coverImage}
                alt=""
                sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
                className="object-cover"
                priority={index === 0}
              />
              <span className="absolute bottom-3 left-3 rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-white">
                {t("articleCount", { count: total })}
              </span>
            </div>
            <div className="flex flex-1 flex-col p-5">
              <h2 className="font-display text-xl font-bold tracking-tight">
                {/* CONT-01: một link chính ở tiêu đề + stretched-link;
                    link Đọc tiếp là hành động phụ nằm trên lớp phủ. */}
                <Link
                  href={`/series/${item.slug}`}
                  className="after:absolute after:inset-0 hover:underline"
                >
                  {item.title}
                </Link>
              </h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                {item.description}
              </p>
              {readCount > 0 && (
                <div className="mt-4">
                  <div
                    className="h-1.5 overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                    aria-valuenow={readCount}
                    aria-valuemin={0}
                    aria-valuemax={total}
                    aria-label={t("progress")}
                  >
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${(readCount / total) * 100}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {t("progressCount", { read: readCount, total })}
                  </p>
                </div>
              )}
              <div className="mt-4 flex items-center justify-between gap-3 text-sm">
                <span className="font-medium text-primary-strong">
                  {t("readInOrder", { count: total })}
                </span>
                <Link
                  href={
                    next
                      ? `/articles/${next.slug}`
                      : `/series/${item.slug}`
                  }
                  className="relative z-10 inline-flex min-h-11 items-center gap-1 font-bold text-accent hover:underline"
                >
                  {readCount === 0
                    ? t("start")
                    : next
                      ? t("continueReading", { position: next.position })
                      : t("readAgain")}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

export type SeriesArticleData = {
  slug: string;
  title: string;
  summary: string;
  readingTime: number;
};

export function SeriesDetail({
  title,
  description,
  coverImage,
  coverCredit,
  articles,
  totalMinutes,
  totalReadingLabel,
}: {
  title: string;
  description: string;
  coverImage: string;
  coverCredit: string;
  articles: SeriesArticleData[];
  totalMinutes: number;
  totalReadingLabel: string;
}) {
  const t = useTranslations("series");
  const read = useReadSlugs();
  const slugs = articles.map((article) => article.slug);
  const total = articles.length;
  const readCount = readCountIn(read, slugs);
  const next = firstUnread(read, slugs);
  const cta = next
    ? {
        href: `/articles/${next.slug}`,
        label:
          readCount === 0
            ? t("startReading")
            : t("continueReading", { position: next.position }),
      }
    : {
        href: `/articles/${articles[0]?.slug ?? ""}`,
        label: t("readAgain"),
      };

  return (
    <>
      <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-9">
        <div className="w-full shrink-0 md:w-[380px]">
          <div className="relative h-52 overflow-hidden rounded-2xl md:h-56">
            {/* CONT-02: bìa chi tiết không có alt mô tả riêng thì alt=""
                (trang trí) — alt={title} cũ khiến SR đọc tiêu đề hai lần. */}
            <AssetImage
              src={coverImage}
              alt=""
              sizes="(min-width: 768px) 380px, 100vw"
              className="object-cover"
              priority
            />
            <span className="absolute bottom-3 left-3 rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-white">
              {t("articleCount", { count: total })}
            </span>
          </div>
          <ImageCredit credit={coverCredit} className="mt-2" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold tracking-[0.14em] text-accent uppercase">
            {t("breadcrumb")}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
            {description}
          </p>
          <ul className="mt-5 flex flex-wrap gap-2 text-sm">
            <li className="rounded-full border px-3.5 py-1.5 font-medium">
              {t("articleCount", { count: total })}
            </li>
            <li className="rounded-full border px-3.5 py-1.5">
              {t("readInOrder", { count: total })}
            </li>
            <li className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5">
              <Clock className="size-4 text-accent" aria-hidden />
              {t("totalReadingTime", { time: totalReadingLabel })}
              <span className="sr-only">({totalMinutes})</span>
            </li>
          </ul>
          <Link
            href={cta.href}
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-6 py-3 font-bold text-accent-foreground transition-opacity hover:opacity-90"
          >
            {cta.label}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          {!next && total > 0 && (
            <p className="mt-3 text-sm font-medium text-primary-strong">
              {t("seriesComplete")}
            </p>
          )}
        </div>
      </div>

      <div className="mt-8 rounded-2xl border bg-card/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-medium">{t("progress")}</span>
          <span className="text-muted-foreground">
            <strong className="text-foreground">
              {t("articlePosition", {
                position: Math.min(readCount + (next ? 1 : 0), total),
                total,
              })}
            </strong>{" "}
            · {t("progressCount", { read: readCount, total })}
          </span>
        </div>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={readCount}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-label={t("progress")}
        >
          <div
            className="h-full rounded-full bg-accent transition-[width]"
            style={{ width: total ? `${(readCount / total) * 100}%` : "0%" }}
          />
        </div>
      </div>

      <section className="mt-10" aria-labelledby="series-path-heading">
        <h2
          id="series-path-heading"
          className="font-display text-2xl font-bold tracking-tight"
        >
          {t("readingPath")}
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {t("readingPathNote")}
        </p>
        <ol className="mt-5 space-y-3">
          {articles.map((article, index) => {
            const done = read.has(article.slug);
            const isNext = next?.slug === article.slug;
            return (
              <li key={article.slug}>
                <Link
                  href={`/articles/${article.slug}`}
                  className={cn(
                    "flex min-h-11 items-center gap-4 rounded-2xl border bg-card/60 p-4 transition-colors hover:border-accent/60 sm:px-5",
                    isNext && "border-accent",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-11 shrink-0 items-center justify-center rounded-full border-2 font-bold",
                      done &&
                        "border-accent bg-accent text-accent-foreground",
                      isNext && !done && "border-accent text-accent",
                    )}
                    aria-hidden
                  >
                    {done ? <Check className="size-5" /> : index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-balance">
                      {article.title}
                      {done && <span className="sr-only"> {t("readDone")}</span>}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-sm leading-relaxed text-muted-foreground">
                      {article.summary}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-sm text-muted-foreground">
                    {isNext && (
                      <span className="mb-0.5 block text-xs font-bold tracking-wide text-accent uppercase">
                        {t("nextUp")}
                      </span>
                    )}
                    {t("readMinutes", { count: article.readingTime })}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}

export type ArticleSeriesStripData = {
  seriesSlug: string;
  seriesTitle: string;
  position: number;
  total: number;
  articleSlugs: string[];
  previous: { slug: string; title: string } | null;
  next: { slug: string; title: string } | null;
};

/**
 * Dải cuối bài viết. Gắn vào trang là đánh dấu bài hiện tại đã đọc —
 * "mở bài" chính là hành động đọc mà tiến độ series ghi nhận.
 */
export function ArticleSeriesStrips({
  currentSlug,
  strips,
}: {
  currentSlug: string;
  strips: ArticleSeriesStripData[];
}) {
  const t = useTranslations("series");
  const [read, setRead] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    const loaded = loadReadSlugs(window.localStorage);
    setRead(markRead(window.localStorage, loaded, currentSlug));
  }, [currentSlug]);

  if (strips.length === 0) return null;

  return (
    <div className="mt-12 space-y-4">
      {strips.map((strip) => {
        const readCount = readCountIn(read, strip.articleSlugs);
        return (
          <nav
            key={strip.seriesSlug}
            aria-label={`${t("inSeries")} ${strip.seriesTitle}`}
            className="rounded-2xl border border-l-4 border-l-accent bg-card/60 p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                {t("inSeries")}{" "}
                <Link
                  href={`/series/${strip.seriesSlug}`}
                  className="font-bold text-accent hover:underline"
                >
                  {strip.seriesTitle}
                </Link>
              </span>
              <span className="text-muted-foreground">
                <strong className="text-foreground">
                  {t("articlePosition", {
                    position: strip.position,
                    total: strip.total,
                  })}
                </strong>{" "}
                · {t("progressCount", { read: readCount, total: strip.total })}
              </span>
            </div>
            <div
              className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={readCount}
              aria-valuemin={0}
              aria-valuemax={strip.total}
aria-label={t("progress")}
            >
              <div
                className="h-full rounded-full bg-accent transition-[width]"
                style={{
                  width: `${(readCount / strip.total) * 100}%`,
                }}
              />
            </div>
            {(strip.previous || strip.next) && (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {strip.previous ? (
                  <Link
                    href={`/articles/${strip.previous.slug}`}
                    className="min-h-11 rounded-xl border bg-background/60 p-4 transition-colors hover:border-accent/60"
                  >
                    <span className="block text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      ← {t("previousInSeries")}
                    </span>
                    <span className="mt-1 block font-semibold text-balance">
                      {strip.position - 1} · {strip.previous.title}
                    </span>
                  </Link>
                ) : (
                  <span aria-hidden />
                )}
                {strip.next && (
                  <Link
                    href={`/articles/${strip.next.slug}`}
                    className="min-h-11 rounded-xl border border-accent bg-background/60 p-4 text-right transition-colors hover:border-accent"
                  >
                    <span className="block text-xs font-medium tracking-wide text-accent uppercase">
                      {t("nextInSeries")} →
                    </span>
                    <span className="mt-1 block font-semibold text-balance">
                      {strip.position + 1} · {strip.next.title}
                    </span>
                  </Link>
                )}
              </div>
            )}
          </nav>
        );
      })}
    </div>
  );
}
