"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, LayoutGrid, Pause, Play } from "lucide-react";

import {
  CATEGORY_COLORS,
  ELEMENTS,
  elementName,
} from "@/lib/periodic-table/elements";
import {
  SUBSHELL_COLORS,
  elementConfigInfo,
  fillingSequence,
  hundBoxes,
  type SubshellLetter,
} from "@/lib/electron-configuration/config";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Slider } from "@/components/ui/slider";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MadelungChart } from "./madelung-chart";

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

/** Chữ mũi tên/nhãn phân lớp: tông sáng trên nền tối, tông đậm trên nền sáng. */
const LETTER_TEXT: Record<SubshellLetter, string> = {
  s: "text-cyan-700 dark:text-cyan-200",
  p: "text-green-700 dark:text-green-200",
  d: "text-amber-700 dark:text-amber-200",
  f: "text-purple-700 dark:text-purple-200",
};

/** "3d6" / "[Ar] 3d6 4s2" → chữ có số mũ, giữ màu theo phân lớp. */
function ConfigTokens({
  tokens,
  className,
}: {
  tokens: { id: string; count: number }[];
  className?: string;
}) {
  return (
    <span className={className}>
      {tokens.map((tok, i) => (
        <span
          key={tok.id}
          className={LETTER_TEXT[tok.id[1] as SubshellLetter]}
        >
          {i > 0 ? " " : ""}
          {tok.id}
          <sup>{tok.count}</sup>
        </span>
      ))}
    </span>
  );
}

/** Dạng rút gọn dạng chuỗi của dữ kiện, tô màu từng token phân lớp. */
function SemanticText({ semantic }: { semantic: string }) {
  return (
    <span>
      {semantic.split(" ").map((tok, i) => {
        const m = tok.match(/^(\d)([spdf])(\d+)$/);
        return (
          <span key={i}>
            {i > 0 ? " " : ""}
            {m ? (
              <span className={LETTER_TEXT[m[2] as SubshellLetter]}>
                {m[1]}
                {m[2]}
                <sup>{m[3]}</sup>
              </span>
            ) : (
              tok
            )}
          </span>
        );
      })}
    </span>
  );
}

export function ElectronConfiguration({ initialZ }: { initialZ: number }) {
  const t = useTranslations("electronConfig");
  const tCategories = useTranslations("periodicTable.categories");
  const locale = useLocale();

  const [z, setZ] = useState(initialZ);
  const [placed, setPlaced] = useState(initialZ);
  const [playing, setPlaying] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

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

  function stopTimer() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setPlaying(false);
  }

  function selectElement(nextZ: number) {
    const clamped = Math.min(118, Math.max(1, nextZ));
    stopTimer();
    setZ(clamped);
    setPlaced(clamped);
  }

  function replay() {
    stopTimer();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPlaced(z);
      return;
    }
    setPlaced(0);
    setPlaying(true);
  }

  useEffect(() => {
    if (!playing) return;
    // Cả hành trình khoảng 3,6 giây dù Z nhỏ hay lớn.
    const interval = Math.min(160, Math.max(28, 3600 / z));
    timer.current = setInterval(() => {
      setPlaced((p) => {
        if (p >= z) {
          stopTimer();
          return p;
        }
        return p + 1;
      });
    }, interval);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, z]);

  const categoryColor = CATEGORY_COLORS[element.category];

  return (
    <div>
      {/* ---------- Hàng chọn nguyên tố ---------- */}
      <section className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-4 sm:gap-5 sm:p-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={t("prevElement")}
            disabled={z <= 1}
            onClick={() => selectElement(z - 1)}
            className="grid size-11 place-items-center rounded-full border bg-background/60 transition hover:bg-accent disabled:opacity-35"
          >
            <ChevronLeft className="size-5" />
          </button>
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
              <span className="absolute top-0.5 left-1.5 text-[11px] leading-none font-bold">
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
          <button
            type="button"
            aria-label={t("nextElement")}
            disabled={z >= 118}
            onClick={() => selectElement(z + 1)}
            className="grid size-11 place-items-center rounded-full border bg-background/60 transition hover:bg-accent disabled:opacity-35"
          >
            <ChevronRight className="size-5" />
          </button>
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
        {/* ---------- Sân khấu chính: sơ đồ ô orbital ---------- */}
        <section className="rounded-2xl border bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-start gap-3">
            <div>
              <h2 className="text-lg font-bold">
                {t("diagramTitle", {
                  name: elementName(element, locale),
                  symbol: element.symbol,
                })}
              </h2>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                {t("diagramSub")}
              </p>
            </div>
            <div className="ml-auto flex gap-3 pt-1 text-xs text-muted-foreground max-sm:ml-0">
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
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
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
                          "grid size-10 place-items-center rounded-[10px] border-[1.5px] text-[15px] font-bold tracking-wide sm:size-11 sm:text-base",
                          LETTER_TEXT[sub.letter],
                          isLastRow &&
                            i === lastBoxIndex &&
                            "shadow-[0_0_14px_rgba(240,190,46,0.45)]",
                        )}
                        style={{
                          borderColor:
                            isLastRow && i === lastBoxIndex
                              ? "#F0BE2E"
                              : `${SUBSHELL_COLORS[sub.letter]}8C`,
                          backgroundColor: `${SUBSHELL_COLORS[sub.letter]}12`,
                        }}
                      >
                        {state === "pair" ? "↑↓" : state === "up" ? "↑" : ""}
                      </div>
                    ))}
                  </div>
                  <div className="text-[13px] whitespace-nowrap text-muted-foreground max-sm:hidden">
                    {here === sub.capacity
                      ? t("electronsFull", { count: here })
                      : t("electronsCount", { count: here })}
                    {here < electrons ? ` / ${electrons}` : ""}
                  </div>
                  {inversionTarget && (
                    <span className="rounded-full border border-cyan-500/40 bg-cyan-500/5 px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-cyan-700 dark:text-cyan-200 max-sm:ml-12">
                      {t("fillsBefore", {
                        first: sub.id,
                        second: inversionTarget.subshell.id,
                      })}
                    </span>
                  )}
                  {isLastRow && complete && (
                    <span className="rounded-full bg-amber-300 px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-[#1A1602] max-sm:ml-12">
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
                tokens={info.occupied
                  .filter((o) => (placedBySubshell.get(o.subshell.id) ?? 0) > 0)
                  .map((o) => ({
                    id: o.subshell.id,
                    count: placedBySubshell.get(o.subshell.id)!,
                  }))}
                className="text-xl font-extrabold tracking-wide break-words sm:text-2xl"
              />
              {info.predicted && (
                <span className="rounded-full border border-amber-500/50 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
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

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {playing ? (
              <button
                type="button"
                onClick={stopTimer}
                className="flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-5 text-sm font-bold text-[#1A1602] transition hover:brightness-105"
              >
                <Pause className="size-4" />
                {t("pause")}
              </button>
            ) : (
              <button
                type="button"
                onClick={replay}
                className="flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-5 text-sm font-bold text-[#1A1602] transition hover:brightness-105"
              >
                <Play className="size-4" />
                {t("replay")}
              </button>
            )}
            <button
              type="button"
              disabled={placed <= 0}
              onClick={() => {
                stopTimer();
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
                setPlaced((p) => Math.min(z, p + 1));
              }}
              className="min-h-11 rounded-xl border bg-background/60 px-4 text-sm font-semibold transition hover:bg-accent disabled:opacity-35"
            >
              {t("stepForward")} ›
            </button>
            <div className="ml-auto text-[13px] text-muted-foreground max-sm:ml-0 max-sm:basis-full">
              {t("progress", { placed, total: z })}
            </div>
          </div>
        </section>

        {/* ---------- Cột phải ---------- */}
        <div className="flex flex-col gap-5">
          <section className="rounded-2xl border bg-card p-4 sm:p-5">
            <h2 className="text-lg font-bold">{t("madelungTitle")}</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              {t("madelungSub")}
            </p>
            <div className="mt-3">
              <MadelungChart
                occupiedIds={
                  new Set(info.occupied.map((o) => o.subshell.id))
                }
                lastSubshellId={info.lastSubshell.id}
                symbol={element.symbol}
              />
            </div>
          </section>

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
                  <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                    {t(textKey)}
                  </p>
                </div>
              </div>
            ))}
          </section>

          {info.isException && (
            <section className="rounded-2xl border border-amber-400/45 bg-amber-400/5 p-4">
              <h3 className="text-[13px] font-bold tracking-wide text-amber-700 uppercase dark:text-amber-200">
                ⚠ {t("exceptionTitle")}
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-foreground/85">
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

      <footer className="mt-5 flex flex-wrap items-start gap-x-5 gap-y-2 rounded-2xl border bg-card p-4 text-[13px] leading-relaxed text-muted-foreground sm:p-5">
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
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[760px]">
          <DialogHeader>
            <DialogTitle>{t("pickerTitle")}</DialogTitle>
          </DialogHeader>
          <div
            className="grid gap-[3px]"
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
                  "grid aspect-square place-items-center rounded-[4px] border text-[11px] font-bold transition hover:brightness-150",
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
        </DialogContent>
      </Dialog>
    </div>
  );
}
