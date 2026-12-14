"use client";

/**
 * Thu phóng hai chiều — chế độ `?mode=dual` của trang /zoom.
 *
 * Một tham số `d` (số bậc độ lớn đã đi từ con người) lái cả hai phía
 * qua `lib/dual-zoom.ts`, nên hai phía không thể lệch tốc độ: cùng một
 * `d` thì cùng một khoảng log tính từ con người. Phía vào chạm giới
 * hạn hiểu biết ở d ≈ 18,2 rồi dừng chờ; phía ra đi tiếp tới d ≈ 26,7.
 * Không nắn tốc độ để hai cảnh đẹp trùng nhau — chủ sản phẩm chốt khi
 * duyệt mockup (2026-12-14).
 *
 * Cảnh là SVG minh hoạ cách điệu (xem dual-zoom-scenes.tsx), hoà mờ
 * giữa các trạm; khung ghi rõ điều đó. Không WebGL: hai panel chạy
 * được trên mọi điện thoại, và hành trình bốn cấp vẫn là nơi xem cảnh
 * 3D thật.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Pause, Play, RotateCcw } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import {
  IN_SPAN,
  IN_STOPS,
  OUT_SPAN,
  OUT_STOPS,
  TOTAL_ORDERS,
  dominantStop,
  dualFinished,
  elapsedSeconds,
  inExponent,
  inHeld,
  outExponent,
  remainingSeconds,
  sceneBlend,
  stopDistance,
  stopExponent,
  type DualStop,
} from "@/lib/dual-zoom";
import { DualStopScene, HumanFigure } from "@/components/zoom/dual-zoom-scenes";

const OUT_COLOR = "#8B5CF6";
const IN_COLOR = "#22D3EE";
const GOLD = "#FFD84D";

/** 27 → 10²⁷, −10 → 10⁻¹⁰. Dùng `<sup>` như hành trình bốn cấp. */
function PowerOfTen({ exp }: { exp: number }) {
  return (
    <>
      10<sup className="ml-px text-[0.72em]">{String(exp).replace("-", "−")}</sup>
    </>
  );
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Một phía của sân khấu: cảnh hoà mờ, thẻ hướng, chú thích trạm, chip số mũ. */
function DualPanel({
  side,
  stops,
  d,
  locale,
}: {
  side: "out" | "in";
  stops: DualStop[];
  d: number;
  locale: string;
}) {
  const t = useTranslations("zoom.dual");
  const blends = sceneBlend(stops, d, side);
  const stop = dominantStop(stops, d, side);
  const exponent = Math.round(side === "out" ? outExponent(d) : inExponent(d));
  const held = side === "in" && inHeld(d) && !dualFinished(d);
  const isOut = side === "out";

  return (
    <div
      className={cn(
        "relative min-h-[300px] overflow-hidden border-white/10 lg:min-h-[520px]",
        isOut
          ? "rounded-t-2xl border border-b-0 bg-[radial-gradient(120%_100%_at_50%_40%,#101B3D_0%,#070D21_55%,#03061A_100%)] lg:rounded-l-2xl lg:rounded-tr-none lg:border-r-0 lg:border-b"
          : "rounded-b-2xl border border-t-0 bg-[radial-gradient(120%_100%_at_50%_45%,#0A2438_0%,#061426_55%,#020A18_100%)] lg:rounded-r-2xl lg:rounded-bl-none lg:border-l-0 lg:border-t",
      )}
    >
      {blends.map((blend) => (
        <div
          key={blend.stop.id}
          className="absolute inset-0"
          style={{
            opacity: blend.opacity,
            transform: `scale(${blend.scale})`,
          }}
        >
          <DualStopScene stopId={blend.stop.id} locale={locale} />
        </div>
      ))}

      <div
        className={cn(
          "absolute top-4 z-10 rounded-full border px-3.5 py-1.5 text-xs font-extrabold tracking-[0.16em] uppercase backdrop-blur-sm",
          isOut
            ? "left-4 border-violet-400/55 bg-indigo-500/15 text-violet-200"
            : "right-4 border-cyan-400/50 bg-cyan-400/10 text-cyan-200",
        )}
      >
        {isOut ? t("tagOut") : t("tagIn")}
      </div>

      {held ? (
        <div className="absolute top-16 right-4 z-10 max-w-[240px] rounded-xl border border-dashed border-amber-300/60 bg-amber-300/10 px-3 py-2 text-right text-xs font-semibold text-amber-100 backdrop-blur-sm">
          {t("heldBadge")}
        </div>
      ) : null}

      <div
        className={cn(
          "absolute right-0 bottom-0 left-0 z-10 bg-gradient-to-b from-transparent to-[#020510]/90 px-5 pt-11 pb-4",
          !isOut && "text-right",
        )}
      >
        <div className="font-display text-2xl font-bold text-white">
          {locale === "en" ? stop.nameEn : stop.name}
        </div>
        <div className="mt-0.5 text-[13.5px] text-slate-300/90">
          {locale === "en" ? stop.captionEn : stop.caption}
        </div>
        <div
          className={cn(
            "mt-2.5 inline-block rounded-[10px] border border-white/15 bg-white/10 px-2.5 py-1 text-[15px] font-extrabold text-white",
          )}
        >
          <PowerOfTen exp={exponent} /> m
        </div>
      </div>
    </div>
  );
}

/** Sống giữa: mốc con người + thước log (desktop) / dải ngang (mobile). */
function DualSpine({ d }: { d: number }) {
  const t = useTranslations("zoom.dual");
  // Thước chạy từ số mũ vũ trụ quan sát được (26,94) xuống giới hạn (−18).
  const top = Math.log10(8.8e26);
  const bottom = -18;
  const pct = (exp: number) => ((top - exp) / (top - bottom)) * 100;
  const ticks = [27, 21, 13, 7, 0, -5, -10, -14, -18];

  return (
    <div className="relative flex items-center gap-3.5 border-x border-white/10 bg-gradient-to-b from-[#0B142E] to-[#070E24] px-4 py-2.5 lg:flex-col lg:border-x-0 lg:border-y lg:px-1 lg:py-3.5">
      <div className="flex items-center gap-2.5 lg:flex-col lg:gap-1.5 lg:text-center">
        <HumanFigure className="h-9 w-5 lg:h-[52px] lg:w-[30px]" />
        <div className="text-xs leading-tight font-bold text-amber-100 lg:text-[11px]">
          {t("humanAnchor")}
          <small className="block font-medium text-slate-400">
            {t("humanStart")}
          </small>
        </div>
      </div>
      <div className="ml-auto text-right text-[11px] leading-snug text-slate-400 lg:hidden">
        {t.rich("scaleNote", {
          top: () => <PowerOfTen exp={27} />,
          bottom: () => <PowerOfTen exp={-18} />,
        })}
      </div>

      <div className="relative mt-3 hidden w-full flex-1 lg:block" aria-hidden>
        <div className="absolute top-0 bottom-0 left-1/2 w-0.5 -translate-x-1/2 bg-gradient-to-b from-violet-500 via-white/25 to-cyan-400" />
        {ticks.map((exp) => (
          <div
            key={exp}
            className="absolute right-0 left-0 flex -translate-y-1/2 items-center text-[11px] font-semibold text-slate-500"
            style={{ top: `${pct(exp)}%` }}
          >
            <i className="mx-auto h-[1.5px] w-[7px] bg-white/35" />
            <span
              className={cn(
                "absolute whitespace-nowrap",
                exp === 0 || exp === -18
                  ? "right-[calc(50%+8px)]"
                  : "left-[calc(50%+8px)]",
              )}
            >
              <PowerOfTen exp={exp} />
              {exp === 0 ? " · 1 m" : ""}
            </span>
          </div>
        ))}
        {/* Chấm vị trí hiện tại hai phía + mốc con người */}
        <div
          className="absolute left-1/2 size-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0B142E]"
          style={{ top: `${pct(outExponent(d))}%`, background: OUT_COLOR }}
        />
        <div
          className="absolute left-1/2 size-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0B142E]"
          style={{ top: `${pct(inExponent(d))}%`, background: IN_COLOR }}
        />
        <div
          className="absolute left-1/2 size-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0B142E]"
          style={{ top: `${pct(Math.log10(1.7))}%`, background: GOLD }}
        />
      </div>
    </div>
  );
}

function StopChips({
  side,
  stops,
  d,
  locale,
  onJump,
}: {
  side: "out" | "in";
  stops: DualStop[];
  d: number;
  locale: string;
  onJump: (d: number) => void;
}) {
  const t = useTranslations("zoom.dual");
  const now = dominantStop(stops, d, side);
  const isOut = side === "out";
  // Chip không gồm trạm mốc con người/lòng bàn tay — nút "chạy lại" lo việc đó.
  const chipStops = stops.slice(1);

  return (
    <div className="rounded-2xl border bg-card p-4 sm:p-[18px]">
      <h3
        className={cn(
          "mb-3 text-xs font-extrabold tracking-[0.13em] uppercase",
          isOut ? "text-violet-600 dark:text-violet-300" : "text-cyan-700 dark:text-cyan-300",
        )}
      >
        {isOut ? t("stopsOutTitle") : t("stopsInTitle")}
      </h3>
      <div className="flex flex-wrap gap-2">
        {chipStops.map((stop) => {
          const distance = stopDistance(stop);
          const isNow = stop.id === now.id;
          const done = d > distance + 0.01 && !isNow;
          const name = locale === "en" ? stop.nameEn : stop.name;
          return (
            <button
              key={stop.id}
              type="button"
              onClick={() => onJump(distance)}
              aria-label={t("jumpTo", { name })}
              aria-current={isNow ? "true" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors",
                stop.limit &&
                  "border-dashed border-amber-500/60 text-amber-700 dark:text-amber-200",
                isNow && isOut && "border-violet-500/70 bg-violet-500/20 text-foreground",
                isNow && !isOut && "border-cyan-500/65 bg-cyan-400/15 text-foreground",
                !isNow && !stop.limit && "bg-muted/50 text-foreground/80 hover:bg-muted",
                done && "text-muted-foreground",
              )}
            >
              {name}
              <small className={cn("font-medium", isNow ? "text-amber-600 dark:text-amber-200" : "text-muted-foreground")}>
                <PowerOfTen exp={stopExponent(stop)} /> m
                {isNow ? ` · ${t("hereNow")}` : ""}
              </small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DualZoom({ onShowJourney }: { onShowJourney: () => void }) {
  const t = useTranslations("zoom.dual");
  const locale = useLocale();
  const [d, setD] = useState(0);
  const [playing, setPlaying] = useState(false);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<number | null>(null);
  const dRef = useRef(0);
  dRef.current = d;

  const finished = dualFinished(d);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    lastRef.current = null;
  }, []);

  useEffect(() => {
    if (!playing) {
      stopLoop();
      return;
    }
    const tick = (now: number) => {
      if (lastRef.current === null) lastRef.current = now;
      const dt = (now - lastRef.current) / 1000;
      lastRef.current = now;
      const next = Math.min(dRef.current + dt, TOTAL_ORDERS);
      setD(next);
      if (next >= TOTAL_ORDERS) {
        setPlaying(false);
        stopLoop();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return stopLoop;
  }, [playing, stopLoop]);

  // Vào chế độ là chạy ngay — trừ khi người xem bật giảm chuyển động,
  // khi đó đứng ở con người và để họ tự tua/bấm trạm.
  useEffect(() => {
    if (!prefersReducedMotion()) setPlaying(true);
  }, []);

  const jump = useCallback((next: number) => {
    setPlaying(false);
    setD(Math.min(Math.max(next, 0), TOTAL_ORDERS));
  }, []);

  const restart = useCallback(() => {
    setD(0);
    setPlaying(true);
  }, []);

  const togglePlay = useCallback(() => {
    if (dualFinished(dRef.current)) {
      restart();
      return;
    }
    setPlaying((p) => !p);
  }, [restart]);

  const spanText = (span: number) =>
    locale === "en" ? span.toFixed(1) : span.toFixed(1).replace(".", ",");

  return (
    <div role="region" aria-label={t("frameLabel")}>
      {/* Sân khấu chia đôi */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_76px_1fr]">
        <DualPanel side="out" stops={OUT_STOPS} d={d} locale={locale} />
        <DualSpine d={d} />
        <DualPanel side="in" stops={IN_STOPS} d={d} locale={locale} />
      </div>
      <p className="mt-2 text-right text-xs text-muted-foreground">
        {t("illustrative")}
      </p>

      {/* Readout + tiến độ + điều khiển */}
      <div className="mt-3 rounded-[18px] border bg-card p-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex items-baseline gap-2.5">
            <span className="text-xs font-extrabold tracking-[0.12em] text-violet-600 uppercase dark:text-violet-300">
              {t("readoutOut")}
            </span>
            <span className="text-[27px] font-extrabold">
              <PowerOfTen exp={Math.round(outExponent(d))} /> m
            </span>
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-xs font-extrabold tracking-[0.12em] text-cyan-700 uppercase dark:text-cyan-300">
              {t("readoutIn")}
            </span>
            <span className="text-[27px] font-extrabold">
              <PowerOfTen exp={Math.round(inExponent(d))} /> m
            </span>
          </div>
          <div className="ml-auto flex flex-wrap gap-x-7 gap-y-2">
            <div className="text-right">
              <span className="block text-xs font-bold tracking-[0.1em] text-muted-foreground uppercase">
                {t("speedLabel")}
              </span>
              <span className="mt-0.5 block text-[15px] font-bold">
                {t.rich("speedValue", {
                  small: (chunks) => (
                    <small className="font-medium text-muted-foreground">{chunks}</small>
                  ),
                })}
              </span>
            </div>
            <div className="text-right">
              <span className="block text-xs font-bold tracking-[0.1em] text-muted-foreground uppercase">
                {t("elapsedLabel")}
              </span>
              <span className="mt-0.5 block text-[15px] font-bold tabular-nums">
                {t("seconds", { value: Math.floor(elapsedSeconds(d)) })}
              </span>
            </div>
            <div className="text-right">
              <span className="block text-xs font-bold tracking-[0.1em] text-muted-foreground uppercase">
                {t("remainingLabel")}
              </span>
              <span className="mt-0.5 block text-[15px] font-bold tabular-nums">
                {t.rich("remainingOut", {
                  value: Math.ceil(remainingSeconds(d)),
                  small: (chunks) => (
                    <small className="font-medium text-muted-foreground">{chunks}</small>
                  ),
                })}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-4">
          <div className="grid grid-cols-[76px_1fr] items-center gap-x-3.5 gap-y-1.5 sm:grid-cols-[88px_1fr]">
            <div className="text-xs font-extrabold tracking-[0.1em] text-violet-600 uppercase dark:text-violet-300">
              {t("readoutOut")}
            </div>
            <div className="relative h-[9px] w-full rounded-full bg-foreground/10">
              <div
                className="absolute top-0 bottom-0 left-0 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                style={{ width: `${(Math.min(d, OUT_SPAN) / OUT_SPAN) * 100}%` }}
              />
              <div
                className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-background bg-white shadow"
                style={{ left: `${(Math.min(d, OUT_SPAN) / OUT_SPAN) * 100}%` }}
              />
              <div className="absolute top-1/2 right-0 size-[15px] translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-violet-500 bg-background" />
            </div>
            <p className="col-start-2 text-xs leading-relaxed text-muted-foreground">
              {t.rich("flagOut", {
                span: spanText(OUT_SPAN),
                b: (chunks) => <b className="text-foreground">{chunks}</b>,
              })}
            </p>
          </div>

          <div className="grid grid-cols-[76px_1fr] items-center gap-x-3.5 gap-y-1.5 sm:grid-cols-[88px_1fr]">
            <div className="text-xs font-extrabold tracking-[0.1em] text-cyan-700 uppercase dark:text-cyan-300">
              {t("readoutIn")}
            </div>
            {/* Thanh phía vào ngắn hơn theo đúng tỉ lệ 18,2/26,7 — không giấu */}
            <div
              className="relative h-[9px] rounded-full bg-foreground/10"
              style={{ width: `${(IN_SPAN / OUT_SPAN) * 100}%` }}
            >
              <div
                className="absolute top-0 bottom-0 left-0 rounded-full bg-gradient-to-r from-cyan-700 to-cyan-400"
                style={{ width: `${(Math.min(d, IN_SPAN) / IN_SPAN) * 100}%` }}
              />
              <div
                className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-background bg-white shadow"
                style={{ left: `${(Math.min(d, IN_SPAN) / IN_SPAN) * 100}%` }}
              />
              <div className="absolute top-1/2 right-0 size-[15px] translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-400 bg-amber-300/25" />
            </div>
            <p className="col-start-2 text-xs leading-relaxed text-muted-foreground">
              {t.rich("flagIn", {
                span: spanText(IN_SPAN),
                limit: () => <PowerOfTen exp={-18} />,
                b: (chunks) => (
                  <b className="text-amber-700 dark:text-amber-200">{chunks}</b>
                ),
              })}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90"
          >
            {finished ? (
              <>
                <RotateCcw className="size-4" /> {t("replay")}
              </>
            ) : playing ? (
              <>
                <Pause className="size-4" /> {t("pause")}
              </>
            ) : (
              <>
                <Play className="size-4" /> {t("play")}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={restart}
            className="inline-flex min-h-11 items-center rounded-xl border bg-muted/50 px-4 text-[13px] font-semibold transition-colors hover:bg-muted"
          >
            {t("restart")}
          </button>
          <input
            type="range"
            min={0}
            max={TOTAL_ORDERS}
            step={0.01}
            value={d}
            onChange={(e) => jump(Number(e.target.value))}
            aria-label={t("scrubLabel")}
            className="h-11 min-w-[160px] flex-1 cursor-pointer accent-amber-400"
          />
          <span className="text-[11.5px] text-muted-foreground">{t("scrubHint")}</span>
        </div>
      </div>

      {/* Chip các trạm */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <StopChips side="out" stops={OUT_STOPS} d={d} locale={locale} onJump={jump} />
        <StopChips side="in" stops={IN_STOPS} d={d} locale={locale} onJump={jump} />
      </div>

      {/* Khối kết — cái kết trung thực của cùng tốc độ */}
      <div className="mt-5 rounded-[18px] border border-amber-400/40 bg-gradient-to-b from-amber-300/10 to-amber-300/[0.03] px-6 py-7 text-center">
        <p className="font-display mx-auto max-w-3xl text-[21px] leading-snug font-bold sm:text-2xl">
          {t.rich("closingQuote", {
            em: (chunks) => (
              <em className="text-amber-600 not-italic dark:text-amber-200">{chunks}</em>
            ),
          })}
        </p>
        <p className="mx-auto mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {t("closingBody", {
            outSpan: spanText(OUT_SPAN),
            inSpan: spanText(IN_SPAN),
          })}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-start gap-x-5 gap-y-2 text-[12.5px] leading-relaxed text-muted-foreground">
        <span className="min-w-[240px] flex-1">{t("footNote")}</span>
        <button
          type="button"
          onClick={onShowJourney}
          className="min-h-11 font-semibold whitespace-nowrap text-cyan-700 hover:underline dark:text-cyan-300"
        >
          {t("linkJourney")}
        </button>
        <Link href="/micro-world" className="inline-flex min-h-11 items-center font-semibold whitespace-nowrap text-cyan-700 hover:underline dark:text-cyan-300">
          {t("linkMicro")}
        </Link>
      </div>
    </div>
  );
}
