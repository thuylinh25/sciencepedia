"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ChevronLeft,
  ChevronRight,
  FastForward,
  LayoutGrid,
  Pause,
  Play,
} from "lucide-react";

import {
  CATEGORY_COLORS,
  ELEMENTS,
  elementName,
} from "@/lib/periodic-table/elements";
import {
  SUBSHELL_COLORS,
  MANUAL_FLIGHT_MS,
  MANUAL_SETTLE_MS,
  elementConfigInfo,
  fillingSequence,
  fillingTiming,
  hundBoxes,
  type ElectronFlight,
  type SubshellLetter,
} from "@/lib/electron-configuration/config";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AtomModel } from "./atom-model";
import { ConfigTokens, LETTER_TEXT, SemanticText } from "./config-text";

/**
 * Công cụ Cấu hình electron — dựng theo mockup Linh duyệt 2026-12-14.
 *
 * Trạng thái duy nhất đáng kể là `placed`: bao nhiêu electron đã đặt
 * vào sơ đồ. Mặc định đặt đủ Z (cấu hình thật hoàn chỉnh); "Lấp lại từ
 * đầu" chạy lại trình tự đặt từng electron (`fillingSequence`), bước
 * tới/lui chỉnh tay. Mọi con số trên trang suy từ `config` của dữ kiện
 * bảng tuần hoàn qua `lib/electron-configuration/config.ts` — không có
 * bảng cấu hình thứ hai trong component này.
 */

const EXCEPTION_COUNT = ELEMENTS.filter(
  (e) => elementConfigInfo(e).isException,
).length;

export type ElectronView = "atom" | "boxes";

export function ElectronConfiguration({
  initialZ,
  initialView = "atom",
}: {
  initialZ: number;
  initialView?: ElectronView;
}) {
  const t = useTranslations("electronConfig");
  const tCategories = useTranslations("periodicTable.categories");
  const locale = useLocale();

  const [z, setZ] = useState(initialZ);
  const [placed, setPlaced] = useState(initialZ);
  // Hai tab của sân khấu dùng chung z/placed: đổi tab không mất
  // nguyên tố hay tiến độ phát lại (Linh duyệt 2026-12-14).
  const [view, setView] = useState<ElectronView>(initialView);

  function selectView(next: ElectronView) {
    setView(next);
    const url = new URL(window.location.href);
    url.searchParams.set("view", next);
    window.history.replaceState(null, "", url);
  }
  const [playing, setPlaying] = useState(false);
  // DELTA-B16: tạm dừng phải TIẾP TỤC được từ đúng electron đang dở,
  // không chỉ có "lấp lại từ đầu". `paused` tách khỏi `playing` để nút
  // chính đổi thành Tiếp tục thay vì phát lại.
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  // Thông báo cho trình đọc màn hình: chỉ các mốc (tạm dừng/tiếp
  // tục/đủ), không đọc từng electron — tiến độ chi tiết nằm ở
  // progressbar bên dưới.
  const [announcement, setAnnouncement] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Chuyến bay electron vào/ra mô hình Bohr: chỉ phát lại và bước
  // từng electron mới gửi chuyến bay; kéo thanh trượt/nhảy nguyên tố
  // thì xoá — electron hiện ngay tại chỗ, không mưa bay.
  const [flight, setFlight] = useState<ElectronFlight | null>(null);
  const flightSeq = useRef(0);
  const placedRef = useRef(placed);
  placedRef.current = placed;
  const viewRef = useRef(view);
  viewRef.current = view;

  function sendFlight(direction: "in" | "out", index: number) {
    if (viewRef.current !== "atom") {
      setFlight(null);
      return;
    }
    flightSeq.current += 1;
    setFlight({ seq: flightSeq.current, direction, index });
  }

  const element = ELEMENTS[z - 1];
  const info = useMemo(() => elementConfigInfo(element), [element]);
  const sequence = useMemo(() => fillingSequence(element), [element]);
  const complete = placed >= z;

  /** Số electron đã đặt vào từng phân lớp ở bước `placed`. */
  const placedBySubshell = useMemo(() => {
    const counts = new Map<string, number>();
    for (let i = 0; i < placed; i++) {
      counts.set(sequence[i], (counts.get(sequence[i]) ?? 0) + 1);
    }
    return counts;
  }, [sequence, placed]);

  const lastPlacedSubshell = placed > 0 ? sequence[placed - 1] : null;

  const placedTokens = info.occupied
    .filter((o) => (placedBySubshell.get(o.subshell.id) ?? 0) > 0)
    .map((o) => ({
      id: o.subshell.id,
      count: placedBySubshell.get(o.subshell.id)!,
    }));

  function stopTimer() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setPlaying(false);
    setPaused(false);
  }

  function pauseFilling() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setPlaying(false);
    setPaused(true);
    setAnnouncement(t("pausedAt", { placed: placedRef.current, total: z }));
  }

  function resumeFilling() {
    setPaused(false);
    setPlaying(true);
    setAnnouncement(t("resumedAt", { placed: placedRef.current, total: z }));
  }

  function skipToEnd() {
    stopTimer();
    setFlight(null);
    setPlaced(z);
    setAnnouncement(t("completeAnnouncement", { total: z }));
  }

  function selectElement(nextZ: number) {
    const clamped = Math.min(118, Math.max(1, nextZ));
    stopTimer();
    setFlight(null);
    setZ(clamped);
    setPlaced(clamped);
  }

  function replay() {
    stopTimer();
    setFlight(null);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPlaced(z);
      return;
    }
    setPlaced(0);
    setAnnouncement("");
    setPlaying(true);
  }

  // Nhịp lấp: electron trước bay xong + lắng xong mới tới electron
  // sau (Linh, 2026-12-15). Timeout NỐI CHUỖI — bước kế chỉ được hẹn
  // sau khi bước trước đã gửi, cách nhau đúng stepMs = flightMs +
  // settleMs — chứ không phải interval cố định để chuyến bay chồng
  // nhau như trước. Fe ~474ms/electron (~12,3s), Og ~290ms (~34,2s).
  const baseTiming = fillingTiming(z);
  // DELTA-B16: tốc độ chia đều cả nhịp bay lẫn lắng — chuyến bay vẫn
  // tuần tự tuyệt đối, chỉ nhanh hơn (Og 34,2s ở 1× → ~8,6s ở 4×).
  const timing = {
    stepMs: baseTiming.stepMs / speed,
    flightMs: baseTiming.flightMs / speed,
    settleMs: baseTiming.settleMs / speed,
  };

  useEffect(() => {
    if (!playing) return;
    let cancelled = false;
    const step = () => {
      if (cancelled) return;
      const p = placedRef.current;
      if (p >= z) {
        setPlaying(false);
        setPaused(false);
        setAnnouncement(t("completeAnnouncement", { total: z }));
        return;
      }
      sendFlight("in", p);
      setPlaced(p + 1);
      // Hẹn bước kế sau trọn một nhịp bay+lắng; electron cuối cũng
      // chờ hết nhịp rồi mới tắt trạng thái phát.
      timer.current = setTimeout(step, timing.stepMs);
    };
    // Nhịp đầu ngắn để người đọc kịp thấy mô hình trống trước khi
    // electron đầu tiên bay vào.
    timer.current = setTimeout(step, 150);
    return () => {
      cancelled = true;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [playing, z, timing.stepMs, t]);

  const categoryColor = CATEGORY_COLORS[element.category];

  return (
    <div>
      {/* ---------- Hàng chọn nguyên tố ---------- */}
      <section className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-4 sm:gap-5 sm:p-5">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t("prevElement")}
            disabled={z <= 1}
            onClick={() => selectElement(z - 1)}
            className="size-11 bg-background/60 hover:bg-accent disabled:opacity-35 lg:size-11"
          >
            <ChevronLeft className="size-5" />
          </Button>
          <div
            className="flex items-center gap-3 rounded-2xl border px-3 py-2"
            style={{
              borderColor: `${categoryColor}73`,
              backgroundColor: `${categoryColor}1A`,
            }}
          >
            <div
              className="relative grid size-11 flex-none place-items-center rounded-[10px] text-xl font-extrabold text-[#1A0E02]"
              style={{ backgroundColor: categoryColor }}
            >
              <span className="absolute top-0.5 left-1.5 text-meta leading-none font-bold">
                {element.number}
              </span>
              {element.symbol}
            </div>
            <div className="leading-tight">
              <div className="text-base font-bold">
                {elementName(element, locale)}
              </div>
              <div className="text-xs text-muted-foreground">
                {locale === "en" ? element.nameVi : element.name} ·{" "}
                {tCategories(element.category)}
              </div>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t("nextElement")}
            disabled={z >= 118}
            onClick={() => selectElement(z + 1)}
            className="size-11 bg-background/60 hover:bg-accent disabled:opacity-35 lg:size-11"
          >
            <ChevronRight className="size-5" />
          </Button>
        </div>

        <div className="min-w-56 flex-1 max-sm:order-3 max-sm:basis-full">
          <div className="mb-1 flex items-baseline justify-between text-xs text-muted-foreground">
            <label htmlFor="electron-z" className="font-medium">
              {t("atomicNumber")}
            </label>
            <span>
              <b className="text-amber-600 dark:text-amber-300">Z = {z}</b> /
              118
            </span>
          </div>
          <Slider
            id="electron-z"
            min={1}
            max={118}
            step={1}
            value={z}
            onChange={(e) => selectElement(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>1 · H</span>
            <span>118 · Og</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-cyan-500/50 bg-cyan-500/5 px-4 text-sm font-semibold text-cyan-700 transition hover:bg-cyan-500/10 dark:text-cyan-200 max-sm:order-2 max-sm:basis-full max-sm:justify-center"
        >
          <LayoutGrid className="size-4" />
          {t("pickFromTable")}
        </button>
      </section>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.52fr_1fr]">
        {/* ---------- Sân khấu chính: hai tab dùng chung trạng thái ---------- */}
        <section className="rounded-2xl border bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-start gap-3">
            <div>
              <h2 className="text-lg font-bold">
                {t(view === "atom" ? "atomTitle" : "diagramTitle", {
                  name: elementName(element, locale),
                  symbol: element.symbol,
                })}
              </h2>
              <p className="mt-0.5 text-panel text-muted-foreground">
                {t(view === "atom" ? "atomSub" : "diagramSub")}
              </p>
            </div>
            <div
              role="tablist"
              aria-label={t("viewTabsLabel")}
              className="ml-auto flex rounded-xl border bg-background/60 p-1 max-sm:ml-0 max-sm:w-full"
            >
              {(
                [
                  ["atom", "tabAtom"],
                  ["boxes", "tabBoxes"],
                ] as const
              ).map(([value, labelKey]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  id={`electron-tab-${value}`}
                  aria-controls={`electron-panel-${value}`}
                  aria-selected={view === value}
                  // DELTA-B17: tablist đúng ngữ nghĩa WAI-ARIA — một
                  // điểm dừng Tab duy nhất (tab đang chọn), phím mũi
                  // tên chuyển tab và đưa focus theo.
                  tabIndex={view === value ? 0 : -1}
                  onClick={() => selectView(value)}
                  onKeyDown={(event) => {
                    const order: ElectronView[] = ["atom", "boxes"];
                    const index = order.indexOf(value);
                    let next: ElectronView | null = null;
                    if (event.key === "ArrowRight")
                      next = order[(index + 1) % order.length];
                    else if (event.key === "ArrowLeft")
                      next =
                        order[(index - 1 + order.length) % order.length];
                    else if (event.key === "Home") next = order[0];
                    else if (event.key === "End")
                      next = order[order.length - 1];
                    if (!next) return;
                    event.preventDefault();
                    selectView(next);
                    document
                      .getElementById(`electron-tab-${next}`)
                      ?.focus();
                  }}
                  className={cn(
                    "min-h-11 flex-1 rounded-lg px-3.5 text-sm font-semibold whitespace-nowrap transition",
                    view === value
                      ? "bg-amber-300 text-stage-accent-ink"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {t(labelKey)}
                </button>
              ))}
            </div>
          </div>

          {view === "atom" ? (
            <div
              role="tabpanel"
              id="electron-panel-atom"
              aria-labelledby="electron-tab-atom"
              className="mt-5"
            >
              <AtomModel
                element={element}
                placed={placed}
                active={view === "atom"}
                flight={flight}
                flightDurationMs={playing ? timing.flightMs : MANUAL_FLIGHT_MS}
                flightSettleMs={playing ? timing.settleMs : MANUAL_SETTLE_MS}
                configTokens={placedTokens}
                semantic={info.semantic}
                unpaired={info.unpaired}
                complete={complete}
                predicted={info.predicted}
              />
            </div>
          ) : (
            <div
              role="tabpanel"
              id="electron-panel-boxes"
              aria-labelledby="electron-tab-boxes"
            >
              <div className="mt-4 flex justify-end gap-3 text-xs text-muted-foreground">
                {(Object.keys(SUBSHELL_COLORS) as SubshellLetter[]).map(
                  (letter) => (
                    <span key={letter}>
                      <i
                        className="mr-1 inline-block size-2.5 rounded-[3px] align-[-1px]"
                        style={{ backgroundColor: SUBSHELL_COLORS[letter] }}
                      />
                      {letter}
                    </span>
                  ),
                )}
              </div>

              <div className="mt-3 flex flex-col gap-2.5">
            {info.occupied.map(({ subshell: sub, electrons }) => {
              const here = placedBySubshell.get(sub.id) ?? 0;
              if (here === 0) return null;
              const boxes = hundBoxes(sub, here);
              const isLastRow = sub.id === lastPlacedSubshell;
              // Ô chứa electron vừa đặt: ô đầu tiên còn "up" khi đang
              // ghép đôi, hoặc ô "up" cuối cùng khi đang ở riêng.
              const lastBoxIndex =
                here <= sub.orbitals
                  ? here - 1
                  : here - sub.orbitals - 1;
              // Nhãn nghịch thứ tự: (n)s lấp trước (n−1)d / (n−2)f.
              const inversionTarget =
                sub.letter === "s" && sub.n >= 4
                  ? info.occupied.find(
                      (o) =>
                        (o.subshell.letter === "d" &&
                          o.subshell.n === sub.n - 1) ||
                        (o.subshell.letter === "f" &&
                          o.subshell.n === sub.n - 2),
                    )
                  : undefined;
              return (
                <div
                  key={sub.id}
                  className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5"
                >
                  <div
                    className={cn(
                      "w-9 flex-none text-right text-base font-extrabold",
                      LETTER_TEXT[sub.letter],
                    )}
                  >
                    {sub.id}
                  </div>
                  <div className="flex gap-1.5">
                    {boxes.map((state, i) => (
                      <div
                        key={i}
                        className={cn(
                          "grid size-10 place-items-center rounded-[10px] border-[1.5px] text-[0.9375rem] font-bold tracking-wide sm:size-11 sm:text-base",
                          LETTER_TEXT[sub.letter],
                          isLastRow &&
                            i === lastBoxIndex &&
                            "shadow-[0_0_14px_rgba(240,190,46,0.45)]",
                        )}
                        style={{
                          borderColor:
                            isLastRow && i === lastBoxIndex
                              ? "var(--stage-accent-deep)"
                              : `${SUBSHELL_COLORS[sub.letter]}8C`,
                          backgroundColor: `${SUBSHELL_COLORS[sub.letter]}12`,
                        }}
                      >
                        {state === "pair" ? "↑↓" : state === "up" ? "↑" : ""}
                      </div>
                    ))}
                  </div>
                  <div className="text-panel whitespace-nowrap text-muted-foreground max-sm:hidden">
                    {here === sub.capacity
                      ? t("electronsFull", { count: here })
                      : t("electronsCount", { count: here })}
                    {here < electrons ? ` / ${electrons}` : ""}
                  </div>
                  {inversionTarget && (
                    <span className="rounded-full border border-cyan-500/40 bg-cyan-500/5 px-2.5 py-0.5 text-meta font-semibold whitespace-nowrap text-cyan-700 dark:text-cyan-200 max-sm:ml-12">
                      {t("fillsBefore", {
                        first: sub.id,
                        second: inversionTarget.subshell.id,
                      })}
                    </span>
                  )}
                  {isLastRow && complete && (
                    <span className="rounded-full bg-amber-300 px-2.5 py-0.5 text-meta font-semibold whitespace-nowrap text-stage-accent-ink max-sm:ml-12">
                      {t("lastElectronHere", { n: z })}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-5 border-t pt-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <ConfigTokens
                tokens={placedTokens}
                className="text-xl font-extrabold tracking-wide break-words sm:text-2xl"
              />
              {info.predicted && (
                <span className="rounded-full border border-amber-500/50 bg-amber-500/10 px-2.5 py-0.5 text-meta font-bold text-amber-700 dark:text-amber-300">
                  {t("predictedBadge")}
                </span>
              )}
            </div>
            {info.predicted && (
              <p className="mt-1.5 text-xs text-amber-600/90 dark:text-amber-400/90">
                {t("predictedNote")}
              </p>
            )}

            <dl
              className={cn(
                "mt-3 flex flex-wrap gap-x-7 gap-y-3 transition-opacity",
                !complete && "invisible",
              )}
              aria-hidden={!complete}
            >
              <div>
                <dt className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                  {t("semanticLabel")}
                </dt>
                <dd className="mt-0.5 text-base font-bold">
                  <SemanticText semantic={info.semantic} />
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                  {t("shellsLabel")}
                </dt>
                <dd className="mt-0.5 text-base font-bold">
                  {element.shells.join(" · ")}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                  {t("unpairedLabel")}
                </dt>
                <dd className="mt-0.5 text-base font-bold">{info.unpaired}</dd>
              </div>
            </dl>
          </div>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {playing ? (
              <button
                type="button"
                onClick={pauseFilling}
                className="flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-5 text-sm font-bold text-stage-accent-ink transition hover:brightness-105"
              >
                <Pause className="size-4" />
                {t("pause")}
              </button>
            ) : paused && !complete ? (
              <>
                <button
                  type="button"
                  onClick={resumeFilling}
                  className="flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-5 text-sm font-bold text-stage-accent-ink transition hover:brightness-105"
                >
                  <Play className="size-4" />
                  {t("resume")}
                </button>
                <button
                  type="button"
                  onClick={replay}
                  className="min-h-11 rounded-xl border bg-background/60 px-4 text-sm font-semibold transition hover:bg-accent"
                >
                  {t("replay")}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={replay}
                className="flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-5 text-sm font-bold text-stage-accent-ink transition hover:brightness-105"
              >
                <Play className="size-4" />
                {t("replay")}
              </button>
            )}
            <button
              type="button"
              disabled={complete}
              onClick={skipToEnd}
              className="flex min-h-11 items-center gap-2 rounded-xl border bg-background/60 px-4 text-sm font-semibold transition hover:bg-accent disabled:opacity-35"
            >
              <FastForward className="size-4" />
              {t("skipToEnd")}
            </button>
            <div
              role="group"
              aria-label={t("speedLabel")}
              className="flex rounded-xl border bg-background/60 p-1"
            >
              {([1, 2, 4] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={speed === value}
                  onClick={() => setSpeed(value)}
                  className={cn(
                    "min-h-11 min-w-11 rounded-lg px-2.5 text-sm font-semibold transition",
                    speed === value
                      ? "bg-amber-300 text-stage-accent-ink"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {value}×
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={placed <= 0}
              onClick={() => {
                stopTimer();
                sendFlight("out", placed - 1);
                setPlaced((p) => Math.max(0, p - 1));
              }}
              className="min-h-11 rounded-xl border bg-background/60 px-4 text-sm font-semibold transition hover:bg-accent disabled:opacity-35"
            >
              ‹ {t("stepBack")}
            </button>
            <button
              type="button"
              disabled={complete}
              onClick={() => {
                stopTimer();
                sendFlight("in", placed);
                setPlaced((p) => Math.min(z, p + 1));
              }}
              className="min-h-11 rounded-xl border bg-background/60 px-4 text-sm font-semibold transition hover:bg-accent disabled:opacity-35"
            >
              {t("stepForward")} ›
            </button>
            <div className="ml-auto text-panel text-muted-foreground max-sm:ml-0 max-sm:basis-full">
              {t("progress", { placed, total: z })}
            </div>
          </div>
          {/* DELTA-B16: thanh tiến độ thật + progressbar cho trình đọc
              màn hình (valuetext đọc đúng câu tiến độ), kèm live
              region chỉ báo các mốc tạm dừng/tiếp tục/đủ. */}
          <div
            role="progressbar"
            aria-label={t("progress", { placed, total: z })}
            aria-valuemin={0}
            aria-valuemax={z}
            aria-valuenow={placed}
            aria-valuetext={t("progress", { placed, total: z })}
            className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div
              aria-hidden
              className="h-full rounded-full bg-amber-400 transition-[width] duration-300"
              style={{ width: `${z === 0 ? 0 : (placed / z) * 100}%` }}
            />
          </div>
          <p aria-live="polite" className="sr-only">
            {announcement}
          </p>
        </section>

        {/* ---------- Cột phải: ba nguyên lý + ngoại lệ ----------
            Sơ đồ đường chéo Madelung đã gỡ theo yêu cầu của Linh
            (2026-12-14); thứ tự lấp vẫn đọc được từ thứ tự hàng của
            sơ đồ ô orbital và thẻ Aufbau dưới đây. */}
        <div className="flex flex-col gap-5">
          <section className="flex flex-col gap-2.5">
            {(
              [
                ["1", "aufbauTitle", "aufbauText", "s"],
                ["2", "pauliTitle", "pauliText", "p"],
                ["3", "hundTitle", "hundText", "d"],
              ] as const
            ).map(([num, titleKey, textKey, letter]) => (
              <div
                key={num}
                className="flex gap-3 rounded-2xl border bg-card p-4"
              >
                <div
                  className={cn(
                    "grid size-9 flex-none place-items-center rounded-[10px] text-base font-extrabold",
                    LETTER_TEXT[letter],
                  )}
                  style={{
                    backgroundColor: `${SUBSHELL_COLORS[letter]}24`,
                  }}
                >
                  {num}
                </div>
                <div>
                  <h3 className="text-sm font-bold">{t(titleKey)}</h3>
                  <p className="mt-0.5 text-panel leading-relaxed text-muted-foreground">
                    {t(textKey)}
                  </p>
                </div>
              </div>
            ))}
          </section>

          {info.isException && (
            <section className="rounded-2xl border border-amber-400/45 bg-amber-400/5 p-4">
              <h3 className="text-panel font-bold tracking-wide text-amber-700 uppercase dark:text-amber-200">
                ⚠ {t("exceptionTitle")}
              </h3>
              <p className="mt-1.5 text-panel leading-relaxed text-foreground/85">
                {t.rich("exceptionBody", {
                  name: elementName(element, locale),
                  symbol: element.symbol,
                  actual: info.semantic,
                  naive: info.naiveSemantic,
                  count: EXCEPTION_COUNT,
                  strong: (chunks) => (
                    <b className="text-foreground">
                      <SemanticText semantic={String(chunks)} />
                    </b>
                  ),
                  strike: (chunks) => (
                    <s className="decoration-red-400/70">
                      <SemanticText semantic={String(chunks)} />
                    </s>
                  ),
                })}
              </p>
            </section>
          )}
        </div>
      </div>

      <footer className="mt-5 flex flex-wrap items-start gap-x-5 gap-y-2 rounded-2xl border bg-card p-4 text-panel leading-relaxed text-muted-foreground sm:p-5">
        <Link
          href="/periodic-table"
          className="flex-none pt-px font-semibold whitespace-nowrap text-cyan-700 hover:underline dark:text-cyan-200"
        >
          ← {t("footerLink")}
        </Link>
        <span className="min-w-60 flex-1">{t("footerNote")}</span>
      </footer>

      {/* ---------- Bảng tuần hoàn thu nhỏ ---------- */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[760px]">
          <DialogHeader>
            <DialogTitle>{t("pickerTitle")}</DialogTitle>
          </DialogHeader>
          {/* DELTA-B17: 18 cột ép vào bề ngang điện thoại cho ô ~14px —
              không chạm nổi. Bảng giữ bề ngang tối thiểu 540px (ô
              ~27px) và cuộn ngang trong hộp thoại ở khổ hẹp; từ sm
              hộp thoại đủ rộng nên không cuộn. */}
          <p className="text-xs text-muted-foreground sm:hidden">
            {t("pickerScrollHint")}
          </p>
          <div className="overflow-x-auto pb-1">
          <div
            className="grid min-w-[540px] gap-[3px]"
            style={{ gridTemplateColumns: "repeat(18, minmax(0, 1fr))" }}
          >
            {ELEMENTS.map((e) => (
              <button
                key={e.number}
                type="button"
                title={`${e.number} · ${elementName(e, locale)}`}
                aria-label={`${e.number} ${elementName(e, locale)}`}
                aria-current={e.number === z || undefined}
                onClick={() => {
                  selectElement(e.number);
                  setPickerOpen(false);
                }}
                className={cn(
                  "grid aspect-square place-items-center rounded-[4px] border text-meta font-bold transition hover:brightness-150",
                  e.number === z &&
                    "ring-2 ring-amber-300 ring-offset-1 ring-offset-background",
                )}
                style={{
                  gridColumn: e.xpos,
                  gridRow: e.ypos,
                  borderColor: `${CATEGORY_COLORS[e.category]}66`,
                  backgroundColor: `${CATEGORY_COLORS[e.category]}26`,
                  color: CATEGORY_COLORS[e.category],
                }}
              >
                {e.symbol}
              </button>
            ))}
          </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
