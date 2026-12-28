"use client";

/**
 * Thu phóng hai chiều — chế độ `?mode=dual` của trang /zoom.
 *
 * MẶC ĐỊNH là đồng bộ cùng tốc độ (chủ sản phẩm chốt "giữ đúng cùng
 * tốc độ", 2026-12-14): một khoảng log chung lái cả hai phía, phía
 * vào chạm giới hạn hiểu biết ở ~18,2 bậc rồi dừng chờ trong khi phía
 * ra đi tiếp tới ~26,7 bậc. Chế độ độc lập là lựa chọn chủ động của
 * người xem (nâng cấp cùng ngày): mỗi phía tự chạy/tự tua; quay lại
 * đồng bộ khoá theo khoảng của phía ra (xem lib/dual-zoom.ts).
 *
 * Hình là phim dựng sẵn, mỗi phía một đoạn (dual-zoom-film.tsx), chủ sản
 * phẩm chọn 2026-12-28 thay cho cảnh SVG và ảnh hoà mờ; khung ghi rõ là
 * cảnh minh hoạ và hồ sơ từng trạm phân biệt mô hình minh hoạ với cấu
 * trúc đo được.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Info, Pause, Play, RotateCcw, X } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  IN_SPAN,
  IN_STOPS,
  OUT_SPAN,
  OUT_STOPS,
  PLAYBACK_SPEEDS,
  advanceDual,
  clampSide,
  currentStop,
  inExponent,
  outExponent,
  relockSync,
  sideExponent,
  sideFinished,
  sideSpan,
  stopDistance,
  stopExponent,
  stopLabel,
  type DualMode,
  type DualSide,
  type DualState,
  type DualStop,
  type PlaybackSpeed,
} from "@/lib/dual-zoom";
import { DualZoomFilm } from "@/components/zoom/dual-zoom-film";

const OUT_COLOR = "#8B5CF6";
const IN_COLOR = "#22D3EE";
const GOLD = "#FFD84D";

/** Hình người vàng: mốc bắt đầu ở sống giữa. */
function HumanFigure({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 52" className={className} aria-hidden>
      <circle cx="15" cy="6" r="5" fill={GOLD} />
      <path
        d="M15 13 L15 30 M15 17 L6 25 M15 17 L24 25 M15 30 L8 48 M15 30 L22 48"
        stroke={GOLD}
        strokeWidth="3.4"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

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

/** Tên trạm đang thấy, hoặc "A → B" ở đoạn giữa hai trạm. */
function labelName(stops: DualStop[], d: number, side: DualSide, locale: string): string {
  const { at, between } = stopLabel(stops, d, side);
  return (at ? [at] : between)
    .map((s) => (locale === "en" ? s.nameEn : s.name))
    .join(" → ");
}

type Selected = { side: DualSide; stop: DualStop } | null;

/** Một phía của sân khấu: phim, thẻ hướng, tên + kích thước, nút hồ sơ. */
function DualPanel({
  side,
  stops,
  d,
  playing,
  speed,
  locale,
  completed,
  waiting,
  onSelect,
  onFilmSettled,
}: {
  side: DualSide;
  stops: DualStop[];
  d: number;
  playing: boolean;
  speed: number;
  locale: string;
  completed: boolean;
  waiting: boolean;
  onSelect: (sel: Selected) => void;
  onFilmSettled: (side: DualSide) => void;
}) {
  const t = useTranslations("zoom.dual");
  const { at } = stopLabel(stops, d, side);
  // Nút hồ sơ luôn mở được: ở đoạn giữa thì mở trạm gần nhất.
  const stop = at ?? currentStop(stops, d, side);
  const exponent = Math.round(sideExponent(side, d));
  const isOut = side === "out";
  const name = locale === "en" ? stop.nameEn : stop.name;

  return (
    <div
      className={cn(
        "relative min-h-[280px] overflow-hidden border-white/10 lg:min-h-[500px]",
        isOut
          ? "rounded-t-2xl border border-b-0 bg-[radial-gradient(120%_100%_at_50%_40%,#101B3D_0%,#070D21_55%,#03061A_100%)] lg:rounded-l-2xl lg:rounded-tr-none lg:border-r-0 lg:border-b"
          : "rounded-b-2xl border border-t-0 bg-[radial-gradient(120%_100%_at_50%_45%,#0A2438_0%,#061426_55%,#020A18_100%)] lg:rounded-r-2xl lg:rounded-bl-none lg:border-l-0 lg:border-t",
      )}
    >
      <DualZoomFilm
        side={side}
        d={d}
        playing={playing}
        speed={speed}
        onSettled={onFilmSettled}
      />

      <div
        className={cn(
          "absolute top-4 z-10 rounded-full border px-3.5 py-1.5 text-xs font-extrabold tracking-[0.16em] uppercase backdrop-blur-glass-sm",
          isOut
            ? "left-4 border-violet-400/60 bg-black/55 text-violet-100"
            : "right-4 border-cyan-400/60 bg-black/55 text-cyan-100",
        )}
      >
        {isOut ? t("tagOut") : t("tagIn")}
      </div>

      <button
        type="button"
        onClick={() => onSelect({ side, stop })}
        aria-label={t("openInfo", { name })}
        className={cn(
          "absolute top-3 z-10 inline-flex size-11 items-center justify-center rounded-full border border-white/20 bg-black/35 text-white backdrop-blur-glass-sm transition-colors hover:bg-black/55",
          isOut ? "right-3" : "left-3",
        )}
      >
        <Info className="size-5" />
      </button>

      {waiting || completed ? (
        <div className="absolute top-16 right-4 z-10 max-w-[240px] rounded-xl border border-dashed border-amber-300/60 bg-black/60 px-3 py-2 text-right text-xs font-semibold text-amber-100 backdrop-blur-glass-sm">
          {completed && !waiting ? t("completed") : t("heldBadge")}
        </div>
      ) : null}

      <div
        className={cn(
          "absolute right-0 bottom-0 left-0 z-10 bg-gradient-to-b from-transparent via-[#020510]/70 via-40% to-[#020510]/95 px-5 pt-14 pb-4",
          !isOut && "text-right",
        )}
      >
        <div className="font-display text-2xl font-bold text-white sm:text-[1.75rem]">
          {labelName(stops, d, side, locale)}
        </div>
        <div className="mt-0.5 text-panel text-white/90">
          {at ? (locale === "en" ? at.captionEn : at.caption) : t("between")}
        </div>
        <div className="mt-2.5 inline-block rounded-[10px] border border-white/15 bg-white/10 px-2.5 py-1 text-[0.9375rem] font-extrabold text-white">
          <PowerOfTen exp={exponent} /> m
        </div>
      </div>
    </div>
  );
}

/** Sống giữa: mốc con người + thước log (desktop) / dải ngang (mobile). */
function DualSpine({ state }: { state: DualState }) {
  const t = useTranslations("zoom.dual");
  const top = Math.log10(8.8e26);
  const bottom = -18;
  const pct = (exp: number) => ((top - exp) / (top - bottom)) * 100;
  const ticks = [27, 21, 13, 7, 0, -5, -10, -14, -18];

  return (
    <div className="relative flex items-center gap-3.5 border-x border-white/10 bg-gradient-to-b from-[#0B142E] to-[#070E24] px-4 py-2.5 lg:flex-col lg:border-x-0 lg:border-y lg:px-1 lg:py-3.5">
      <div className="flex items-center gap-2.5 lg:flex-col lg:gap-1.5 lg:text-center">
        <HumanFigure className="h-9 w-5 lg:h-[52px] lg:w-[30px]" />
        <div className="text-xs leading-tight font-bold text-amber-100 lg:text-meta">
          {t("humanAnchor")}
          <small className="block font-medium text-stage-faint">
            {t("humanStart")}
          </small>
        </div>
      </div>
      <div className="ml-auto text-right text-meta leading-snug text-stage-faint lg:hidden">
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
            className="absolute right-0 left-0 flex -translate-y-1/2 items-center text-meta font-semibold text-stage-ghost"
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
        <div
          className="absolute left-1/2 size-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0B142E]"
          style={{ top: `${pct(sideExponent("out", state.out))}%`, background: OUT_COLOR }}
        />
        <div
          className="absolute left-1/2 size-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0B142E]"
          style={{ top: `${pct(sideExponent("in", state.inn))}%`, background: IN_COLOR }}
        />
        <div
          className="absolute left-1/2 size-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0B142E]"
          style={{ top: `${pct(Math.log10(1.7))}%`, background: GOLD }}
        />
      </div>
    </div>
  );
}

/** Hồ sơ thang đo của trạm được chọn — nằm dưới sân khấu, không che cảnh. */
function InfoPanel({
  selected,
  locale,
  onClose,
}: {
  selected: NonNullable<Selected>;
  locale: string;
  onClose: () => void;
}) {
  const t = useTranslations("zoom.dual");
  const { side, stop } = selected;
  const isOut = side === "out";
  return (
    <section
      aria-label={t("infoTitle")}
      className={cn(
        "mt-3 rounded-2xl border bg-card p-4 sm:p-5",
        isOut ? "border-violet-500/35" : "border-cyan-500/35",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "text-xs font-extrabold tracking-[0.14em] uppercase",
              isOut ? "text-violet-600 dark:text-violet-300" : "text-cyan-700 dark:text-cyan-300",
            )}
          >
            {t("infoTitle")} · {isOut ? t("readoutOut") : t("readoutIn")}
          </p>
          <h3 className="font-display mt-1 text-xl font-bold">
            {locale === "en" ? stop.nameEn : stop.name}
            <span className="ml-2.5 align-middle text-sm font-extrabold text-muted-foreground">
              <PowerOfTen exp={stopExponent(stop)} /> m
            </span>
          </h3>
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={onClose}
          aria-label={t("closeInfo")}
          className="size-11 shrink-0 bg-muted/50 hover:bg-muted lg:size-11"
        >
          <X className="size-5" />
        </Button>
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-3 text-sm leading-relaxed sm:grid-cols-2">
        <div>
          <dt className="text-xs font-extrabold tracking-[0.12em] text-muted-foreground uppercase">
            {t("scaleLabel")}
          </dt>
          <dd className="mt-0.5">{locale === "en" ? stop.captionEn : stop.caption}</dd>
          <dd className="mt-1.5 text-xs font-semibold text-amber-700 dark:text-amber-200">
            {stop.illustrative ? t("illustrativeModel") : t("measuredStructure")}
          </dd>
        </div>
        <div>
          <dd>{locale === "en" ? stop.explainEn : stop.explain}</dd>
          <dt className="mt-2.5 text-xs font-extrabold tracking-[0.12em] text-muted-foreground uppercase">
            {t("factLabel")}
          </dt>
          <dd className="mt-0.5">{locale === "en" ? stop.factEn : stop.fact}</dd>
        </div>
      </dl>
      {stop.href ? (
        <Link
          href={stop.href}
          className="mt-3 inline-flex min-h-11 items-center font-semibold text-cyan-700 hover:underline dark:text-cyan-300"
        >
          {t("related")} →
        </Link>
      ) : null}
    </section>
  );
}

function StopChips({
  side,
  stops,
  d,
  locale,
  onJump,
}: {
  side: DualSide;
  stops: DualStop[];
  d: number;
  locale: string;
  onJump: (side: DualSide, stop: DualStop) => void;
}) {
  const t = useTranslations("zoom.dual");
  const now = stopLabel(stops, d, side).at;
  const isOut = side === "out";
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
          const isNow = stop.id === now?.id;
          const done = d > distance + 0.01 && !isNow;
          const name = locale === "en" ? stop.nameEn : stop.name;
          return (
            <button
              key={stop.id}
              type="button"
              onClick={() => onJump(side, stop)}
              aria-label={t("jumpTo", { name })}
              aria-current={isNow ? "true" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-panel font-semibold transition-colors",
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

/** Một thanh tua tương tác đầy đủ: mốc trạm, bong bóng khi kéo, trạng thái. */
function SideSlider({
  side,
  stops,
  d,
  locale,
  playing,
  completed,
  waiting,
  independent,
  onScrub,
  onToggleSide,
}: {
  side: DualSide;
  stops: DualStop[];
  d: number;
  locale: string;
  playing: boolean;
  completed: boolean;
  waiting: boolean;
  independent: boolean;
  onScrub: (side: DualSide, d: number) => void;
  onToggleSide: (side: DualSide) => void;
}) {
  const t = useTranslations("zoom.dual");
  const [dragging, setDragging] = useState(false);
  const isOut = side === "out";
  const span = sideSpan(side);
  const stopName = labelName(stops, d, side, locale);
  const exponent = Math.round(sideExponent(side, d));
  const stateText = completed
    ? waiting
      ? t("waiting")
      : t("completed")
    : playing
      ? t("statePlaying")
      : d > 0
        ? t("statePaused")
        : t("stateReady");

  return (
    <div className="grid grid-cols-[64px_1fr_auto] items-center gap-x-3 sm:grid-cols-[84px_1fr_auto]">
      <span
        className={cn(
          "text-xs font-extrabold tracking-[0.1em] uppercase",
          isOut ? "text-violet-600 dark:text-violet-300" : "text-cyan-700 dark:text-cyan-300",
        )}
      >
        {isOut ? t("readoutOut") : t("readoutIn")}
      </span>

      <div className="relative pt-1">
        {dragging ? (
          <div
            className="pointer-events-none absolute -top-6 z-10 -translate-x-1/2 rounded-lg border border-white/15 bg-black/80 px-2 py-0.5 text-xs font-bold whitespace-nowrap text-white"
            style={{ left: `${Math.min(Math.max((d / span) * 100, 6), 94)}%` }}
            aria-hidden
          >
            {stopName} · <PowerOfTen exp={exponent} /> m
          </div>
        ) : null}
        <input
          type="range"
          min={0}
          max={span}
          step={0.01}
          value={d}
          onChange={(e) => onScrub(side, Number(e.target.value))}
          onPointerDown={() => setDragging(true)}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
          onFocus={() => setDragging(true)}
          onBlur={() => setDragging(false)}
          aria-label={isOut ? t("scrubOut") : t("scrubIn")}
          aria-valuetext={`${stopName}, 10^${exponent} m`}
          className={cn(
            "h-11 w-full cursor-pointer",
            isOut ? "accent-violet-500" : "accent-cyan-400",
          )}
        />
        {/* Mốc trạm trên thanh tua — tooltip bằng title, bấm chip để nhảy */}
        <div className="pointer-events-none relative -mt-3.5 h-2" aria-hidden>
          {stops.slice(1).map((s) => (
            <span
              key={s.id}
              title={`${locale === "en" ? s.nameEn : s.name} · 10^${stopExponent(s)} m`}
              className={cn(
                "absolute top-0 size-[7px] -translate-x-1/2 rounded-full border",
                s.limit
                  ? "border-amber-400 bg-amber-300/40"
                  : isOut
                    ? "border-violet-400/70 bg-background"
                    : "border-cyan-400/70 bg-background",
              )}
              style={{ left: `${(stopDistance(s) / span) * 100}%` }}
            />
          ))}
        </div>
      </div>

      <span className="flex items-center gap-2">
        <span
          className={cn(
            "hidden text-xs font-bold whitespace-nowrap sm:inline",
            completed ? "text-amber-700 dark:text-amber-200" : "text-muted-foreground",
          )}
        >
          {stateText}
        </span>
        {independent ? (
          <button
            type="button"
            onClick={() => onToggleSide(side)}
            aria-label={
              playing
                ? isOut
                  ? t("pauseOut")
                  : t("pauseIn")
                : isOut
                  ? t("playOut")
                  : t("playIn")
            }
            className="inline-flex size-11 items-center justify-center rounded-full border bg-muted/50 transition-colors hover:bg-muted"
          >
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          </button>
        ) : null}
      </span>
    </div>
  );
}

export function DualZoom({ onShowJourney }: { onShowJourney: () => void }) {
  const t = useTranslations("zoom.dual");
  const locale = useLocale();
  const [mode, setMode] = useState<DualMode>("sync");
  const [state, setState] = useState<DualState>({ out: 0, inn: 0 });
  const [playing, setPlaying] = useState({ out: false, inn: false });
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [selected, setSelected] = useState<Selected>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<number | null>(null);
  const liveRef = useRef({ state, playing, speed, mode });
  liveRef.current = { state, playing, speed, mode };

  const outDone = sideFinished("out", state.out);
  const inDone = sideFinished("in", state.inn);
  const anyPlaying = playing.out || playing.inn;
  const syncFinished = mode === "sync" && outDone;
  const inWaiting = mode === "sync" && inDone && !outDone;

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    lastRef.current = null;
  }, []);

  useEffect(() => {
    if (!anyPlaying) {
      stopLoop();
      return;
    }
    const tick = (now: number) => {
      if (lastRef.current === null) lastRef.current = now;
      const dt = Math.min((now - lastRef.current) / 1000, 0.1);
      lastRef.current = now;
      const live = liveRef.current;
      const next = advanceDual(live.state, dt, live.speed, live.mode, live.playing);
      setState(next);
      const nextPlaying = {
        out: live.playing.out && !sideFinished("out", next.out),
        inn:
          live.playing.inn &&
          !sideFinished("in", next.inn) &&
          !(live.mode === "sync" && sideFinished("out", next.out)),
      };
      if (nextPlaying.out !== live.playing.out || nextPlaying.inn !== live.playing.inn) {
        setPlaying(nextPlaying);
      }
      if (!nextPlaying.out && !nextPlaying.inn) {
        stopLoop();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return stopLoop;
  }, [anyPlaying, stopLoop]);

  /* Tự chạy khi cả hai phim đã sẵn sàng, để người xem không lỡ đoạn đầu; mạng
     chậm quá 8 giây thì chạy luôn với ảnh chờ. Người xem bấm trước thì thôi. */
  const autoStarted = useRef(false);
  const settled = useRef(new Set<DualSide>());
  const autoStart = useCallback(() => {
    if (autoStarted.current) return;
    autoStarted.current = true;
    if (!prefersReducedMotion()) setPlaying({ out: true, inn: true });
  }, []);
  const onFilmSettled = useCallback(
    (side: DualSide) => {
      settled.current.add(side);
      if (settled.current.size === 2) autoStart();
    },
    [autoStart],
  );
  useEffect(() => {
    const timer = window.setTimeout(autoStart, 8000);
    return () => window.clearTimeout(timer);
  }, [autoStart]);

  const restart = useCallback(() => {
    autoStarted.current = true;
    setState({ out: 0, inn: 0 });
    setPlaying({ out: true, inn: true });
  }, []);

  const toggleMain = useCallback(() => {
    autoStarted.current = true;
    const live = liveRef.current;
    if (live.mode === "sync" && sideFinished("out", live.state.out)) {
      restart();
      return;
    }
    if (live.playing.out || live.playing.inn) {
      setPlaying({ out: false, inn: false });
    } else {
      setPlaying({
        out: !sideFinished("out", live.state.out),
        inn: !sideFinished("in", live.state.inn),
      });
    }
  }, [restart]);

  const toggleSide = useCallback((side: DualSide) => {
    autoStarted.current = true;
    setPlaying((p) => {
      const live = liveRef.current;
      const key = side === "out" ? "out" : "inn";
      if (!p[key] && sideFinished(side, live.state[key])) {
        // Phía đã hoàn thành: chạy lại riêng phía đó từ con người.
        setState((s) => ({ ...s, [key]: 0 }));
        return { ...p, [key]: true };
      }
      return { ...p, [key]: !p[key] };
    });
  }, []);

  const scrub = useCallback(
    (side: DualSide, d: number) => {
      autoStarted.current = true;
      setPlaying((p) =>
        mode === "sync" ? { out: false, inn: false } : { ...p, [side === "out" ? "out" : "inn"]: false },
      );
      setState((s) => {
        if (mode === "sync") {
          const shared = clampSide("out", d);
          return { out: shared, inn: Math.min(shared, IN_SPAN) };
        }
        return side === "out"
          ? { ...s, out: clampSide("out", d) }
          : { ...s, inn: clampSide("in", d) };
      });
    },
    [mode],
  );

  const jumpToStop = useCallback(
    (side: DualSide, stop: DualStop) => {
      scrub(side, stopDistance(stop));
      setSelected({ side, stop });
    },
    [scrub],
  );

  const switchMode = useCallback((next: DualMode) => {
    setMode((prev) => {
      if (prev === next) return prev;
      if (next === "sync") {
        setState((s) => relockSync(s));
        setPlaying((p) => {
          const both = p.out || p.inn;
          return { out: both, inn: both };
        });
      }
      return next;
    });
  }, []);

  const spanText = (span: number) =>
    locale === "en" ? span.toFixed(1) : span.toFixed(1).replace(".", ",");

  const mainLabel = syncFinished
    ? t("replay")
    : anyPlaying
      ? t("pause")
      : state.out > 0 || state.inn > 0
        ? t("resume")
        : t("play");

  return (
    <div role="region" aria-label={t("frameLabel")}>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_76px_1fr]">
        <DualPanel
          side="out"
          stops={OUT_STOPS}
          d={state.out}
          playing={playing.out}
          speed={speed}
          locale={locale}
          completed={outDone}
          waiting={false}
          onSelect={setSelected}
          onFilmSettled={onFilmSettled}
        />
        <DualSpine state={state} />
        <DualPanel
          side="in"
          stops={IN_STOPS}
          d={state.inn}
          playing={playing.inn}
          speed={speed}
          locale={locale}
          completed={inDone}
          waiting={inWaiting}
          onSelect={setSelected}
          onFilmSettled={onFilmSettled}
        />
      </div>
      <p className="mt-2 text-right text-xs text-muted-foreground">
        {t("illustrative")}
      </p>

      {selected ? (
        <InfoPanel
          selected={selected}
          locale={locale}
          onClose={() => setSelected(null)}
        />
      ) : null}

      {/* Bảng điều khiển gọn: hàng nút + hai thanh tua; số liệu chi tiết gập lại */}
      <div className="mt-3 rounded-[18px] border bg-card px-4 py-3 sm:px-5">
        <div className="flex flex-col gap-x-5 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2.5 lg:max-w-[580px]">
          <Button
            type="button"
            onClick={toggleMain}
            className="min-h-11 rounded-xl px-4 font-bold hover:bg-primary hover:opacity-90 lg:h-11"
          >
            {syncFinished ? (
              <RotateCcw className="size-4" />
            ) : anyPlaying ? (
              <Pause className="size-4" />
            ) : (
              <Play className="size-4" />
            )}
            {mainLabel}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={restart}
            className="min-h-11 rounded-xl bg-muted/50 px-3.5 text-panel font-semibold hover:bg-muted lg:h-11"
          >
            {t("restart")}
          </Button>

          <div
            role="group"
            aria-label={t("modeSync")}
            className="inline-flex rounded-full border bg-muted/40 p-1"
          >
            {(
              [
                ["sync", t("modeSync")],
                ["independent", t("modeIndependent")],
              ] as [DualMode, string][]
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                aria-pressed={mode === m}
                className={cn(
                  "max-lg:min-h-11 min-h-9 rounded-full px-3 text-xs font-bold whitespace-nowrap transition-colors",
                  mode === m
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label={t("speed")}
            className="inline-flex items-center gap-1 rounded-full border bg-muted/40 p-1"
          >
            <span className="pr-1 pl-2 text-xs font-extrabold tracking-wide text-muted-foreground uppercase">
              {t("speed")}
            </span>
            {PLAYBACK_SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                aria-pressed={speed === s}
                className={cn(
                  "max-lg:min-h-11 min-h-9 min-w-11 rounded-full px-2 text-xs font-bold tabular-nums transition-colors",
                  speed === s
                    ? "bg-amber-400 text-black"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {locale === "en" ? `${s}×` : `${String(s).replace(".", ",")}×`}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            aria-expanded={showAdvanced}
            className="inline-flex min-h-11 items-center text-panel font-semibold text-muted-foreground hover:text-foreground"
          >
            {t("advanced")} {showAdvanced ? "▴" : "▾"}
          </button>
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <SideSlider
            side="out"
            stops={OUT_STOPS}
            d={state.out}
            locale={locale}
            playing={playing.out}
            completed={outDone}
            waiting={false}
            independent={mode === "independent"}
            onScrub={scrub}
            onToggleSide={toggleSide}
          />
          <SideSlider
            side="in"
            stops={IN_STOPS}
            d={state.inn}
            locale={locale}
            playing={playing.inn}
            completed={inDone}
            waiting={inWaiting}
            independent={mode === "independent"}
            onScrub={scrub}
            onToggleSide={toggleSide}
          />
        </div>
        </div>

        {showAdvanced ? (
        <div className="mt-2 border-t pt-3">
          <p className="pb-2 text-xs leading-relaxed text-muted-foreground">
            {mode === "sync" ? t("syncNote") : t("independentNote")}
          </p>
          <div className="grid grid-cols-1 gap-2 pb-2 text-panel leading-relaxed text-muted-foreground sm:grid-cols-2">
            <p>
              {t.rich("flagOut", {
                span: spanText(OUT_SPAN),
                b: (chunks) => <b className="text-foreground">{chunks}</b>,
              })}
              {" · "}
              <PowerOfTen exp={Math.round(outExponent(state.out))} /> m
            </p>
            <p>
              {t.rich("flagIn", {
                span: spanText(IN_SPAN),
                limit: () => <PowerOfTen exp={-18} />,
                b: (chunks) => (
                  <b className="text-amber-700 dark:text-amber-200">{chunks}</b>
                ),
              })}
              {" · "}
              <PowerOfTen exp={Math.round(inExponent(state.out))} /> m
            </p>
            <p>
              {t("speedLabel")}:{" "}
              {t.rich("speedValue", {
                small: (chunks) => <small>{chunks}</small>,
              })}{" "}
              × {speed}
            </p>
            <p>
              {outDone ? t("completed") : t("statePlaying")} ·{" "}
              {inDone ? t("completed") : t("statePlaying")}
            </p>
          </div>
        </div>
        ) : null}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <StopChips side="out" stops={OUT_STOPS} d={state.out} locale={locale} onJump={jumpToStop} />
        <StopChips side="in" stops={IN_STOPS} d={state.inn} locale={locale} onJump={jumpToStop} />
      </div>

      <div className="mt-5 rounded-[18px] border border-amber-400/40 bg-gradient-to-b from-amber-300/10 to-amber-300/[0.03] px-6 py-7 text-center">
        <p className="font-display mx-auto max-w-3xl text-[1.3125rem] leading-snug font-bold sm:text-2xl">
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

      <div className="mt-4 flex flex-wrap items-start gap-x-5 gap-y-2 text-panel leading-relaxed text-muted-foreground">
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
