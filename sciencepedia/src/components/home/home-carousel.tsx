"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Carousel sáu miền khoa học ở đầu trang chủ (Linh duyệt theo ảnh
 * tham chiếu 2026-12-22): mỗi panel full màn, vuốt ngang scroll-snap
 * thuần CSS, mũi tên + chấm + phím mũi tên, không tự chạy.
 *
 * Ảnh panel dựng từ asset production hiện hành (explore/* trên R2),
 * cắt vùng khoa học và đặt mô hình trọn vẹn trong khung — nguồn và
 * tọa độ cắt ở thư mục mockup homepage-swipe-mockup-2026-12-22.
 * Bản desktop/mobile riêng để mô hình không khuyết ở khung dọc.
 * Panel sau lazy-load, panel đầu priority (LCP). Không WebGL thêm.
 */

const PANELS = [
  { slug: "space", href: "/solar-system", accent: "#FACC15" },
  { slug: "biology", href: "/micro-world", accent: "#34D399" },
  { slug: "chemistry", href: "/reaction-lab", accent: "#FB923C" },
  { slug: "cosmos", href: "/universe", accent: "#A78BFA" },
  { slug: "physics", href: "/electron-configuration", accent: "#22D3EE" },
  { slug: "earth", href: "/earth-live", accent: "#38BDF8" },
] as const;

type PanelText = { chip: string; title: string; desc: string; cta: string };

export type CarouselText = {
  label: string;
  prev: string;
  next: string;
  panels: PanelText[];
};

export function HomeCarousel({
  text: t,
  searchForm,
}: {
  text: CarouselText;
  // Ô tìm kiếm là Server Component (getTranslations) nên trang chủ
  // render sẵn rồi truyền vào; import thẳng vào client component này
  // làm prerender /vi và /en thất bại (build Cloudflare 22/12/2026).
  searchForm: ReactNode;
}) {
  const panels = t.panels;
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  const goTo = useCallback((next: number) => {
    const track = trackRef.current;
    if (!track) return;
    const clamped = Math.max(0, Math.min(PANELS.length - 1, next));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({
      left: clamped * track.clientWidth,
      behavior: reduce ? "auto" : "smooth",
    });
    setIndex(clamped);
  }, []);

  const onScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    setIndex(Math.round(track.scrollLeft / track.clientWidth));
  }, []);

  return (
    <section aria-label={t.label} className="relative bg-[#0B1020]">
      <div
        ref={trackRef}
        onScroll={onScroll}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") goTo(index + 1);
          if (event.key === "ArrowLeft") goTo(index - 1);
        }}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary motion-reduce:scroll-auto [&::-webkit-scrollbar]:hidden"
      >
        {PANELS.map((panel, i) => {
          const text = panels[i];
          return (
            <article
              key={panel.slug}
              aria-roledescription="slide"
              aria-label={`${i + 1} / ${PANELS.length}`}
              className="relative h-[92dvh] w-full shrink-0 snap-start overflow-hidden lg:h-[calc(100dvh-5rem)]"
            >
              <picture>
                <source
                  media="(max-width: 1023px)"
                  srcSet={`/home-carousel/${panel.slug}-mobile.jpg`}
                />
                <img
                  src={`/home-carousel/${panel.slug}-desktop.jpg`}
                  alt=""
                  width={1920}
                  height={1104}
                  loading={i === 0 ? "eager" : "lazy"}
                  fetchPriority={i === 0 ? "high" : "auto"}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </picture>
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-[#0B1020]/92 via-[#0B1020]/25 to-transparent lg:bg-gradient-to-r lg:from-[#0B1020]/88 lg:via-[#0B1020]/35 lg:via-45% lg:to-transparent"
              />
              <div className="container-page relative z-10 flex h-full flex-col justify-end pb-28 lg:justify-center lg:pb-24">
                <div className="max-w-xl">
                  <p
                    className="inline-flex w-fit items-center rounded-full border px-3.5 py-1.5 text-meta font-bold tracking-[0.14em]"
                    style={{ borderColor: panel.accent, color: panel.accent }}
                  >
                    {text.chip}
                  </p>
                  {i === 0 ? (
                    <h1 className="mt-5 font-display text-4xl leading-[1.18] font-bold tracking-tight text-balance text-white sm:text-5xl xl:text-6xl">
                      {text.title}
                    </h1>
                  ) : (
                    <h2 className="mt-5 font-display text-4xl leading-[1.18] font-bold tracking-tight text-balance text-white sm:text-5xl xl:text-6xl">
                      {text.title}
                    </h2>
                  )}
                  <p className="mt-4 max-w-md text-base leading-[1.6] text-pretty text-white/85 [text-shadow:0_1px_18px_rgba(3,5,12,0.65)] sm:text-lg">
                    {text.desc}
                  </p>
                  <Link
                    href={panel.href}
                    className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-6 py-3 text-base font-bold text-primary-foreground transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {text.cta}
                    <ArrowRight aria-hidden className="size-4" />
                  </Link>
                  {i === 0 && (
                    <div className="mt-6 max-w-md">
                      {searchForm}
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="container-page pointer-events-none absolute inset-x-0 bottom-8 z-20 flex items-center gap-4">
        <div className="pointer-events-auto flex items-center gap-3">
          <button
            type="button"
            aria-label={t.prev}
            disabled={index === 0}
            onClick={() => goTo(index - 1)}
            className="flex size-11 items-center justify-center rounded-full border border-white/25 text-white transition hover:border-white/60 disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <span className="text-sm font-semibold text-white/80 tabular-nums">
            {String(index + 1).padStart(2, "0")} / {String(PANELS.length).padStart(2, "0")}
          </span>
          <button
            type="button"
            aria-label={t.next}
            disabled={index === PANELS.length - 1}
            onClick={() => goTo(index + 1)}
            className="flex size-11 items-center justify-center rounded-full border border-white/25 text-white transition hover:border-white/60 disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ChevronRight aria-hidden className="size-5" />
          </button>
        </div>
        <div className="pointer-events-auto flex items-center gap-2">
          {PANELS.map((panel, i) => (
            <button
              key={panel.slug}
              type="button"
              aria-label={`${i + 1} / ${PANELS.length}`}
              aria-current={i === index}
              onClick={() => goTo(i)}
              className="flex size-11 items-center justify-center focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span
                aria-hidden
                className={cn(
                  "h-2 rounded-full transition-all",
                  i === index ? "w-7 bg-primary" : "w-2 bg-white/35",
                )}
              />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
