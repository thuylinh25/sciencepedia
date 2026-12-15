"use client";

import { useCallback, useRef } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";

import { FINAL_YEAR, FIRST_YEAR, FORK_YEAR, type ScenarioKey } from "@/lib/climate";
import { cn } from "@/lib/utils";
import { BOTTOM_BAR_PANEL } from "@/components/tools/shell-kit";

/**
 * Thanh thời gian 1880 → 2100 — điều khiển duy nhất của cả trang. Sau
 * 2025 (năm quan trắc cuối) rãnh tách thành hai sợi kịch bản IPCC: sợi
 * được chọn sáng lên, sợi còn lại mờ đi; chưa chọn thì cả hai cùng mờ và
 * ghi chú rẽ nhánh hiện rõ. Trượt bằng con trỏ, phím mũi tên (qua input
 * range phủ trong suốt — giữ đúng ngữ nghĩa slider cho trình đọc màn
 * hình) hoặc nút bước (Shift = 10 năm).
 */

const SPAN = FINAL_YEAR - FIRST_YEAR;
const pct = (year: number) => ((year - FIRST_YEAR) / SPAN) * 100;

const LABEL_YEARS = [1880, 1950, 2000, 2025, 2050, 2100];
export const SPEEDS = [0.5, 1, 2] as const;
export type Speed = (typeof SPEEDS)[number];

export function TimeMachineBar({
  year,
  onYearChange,
  playing,
  onTogglePlay,
  speed,
  onSpeedChange,
  scenario,
}: {
  year: number;
  onYearChange: (year: number) => void;
  playing: boolean;
  onTogglePlay: () => void;
  speed: Speed;
  onSpeedChange: (speed: Speed) => void;
  scenario: ScenarioKey | null;
}) {
  const t = useTranslations("earthClimate.timeline");
  const trackRef = useRef<HTMLDivElement>(null);

  const yearFromClientX = useCallback((clientX: number) => {
    const el = trackRef.current;
    if (!el) return FIRST_YEAR;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return Math.round(FIRST_YEAR + ratio * SPAN);
  }, []);

  const handlePointer = (e: React.PointerEvent) => {
    if (e.type === "pointerdown") {
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      onYearChange(yearFromClientX(e.clientX));
    } else if (e.type === "pointermove" && e.buttons > 0) {
      onYearChange(yearFromClientX(e.clientX));
    }
  };

  const step = (dir: 1 | -1) => (e: React.MouseEvent) => {
    const delta = (e.shiftKey ? 10 : 1) * dir;
    onYearChange(Math.min(FINAL_YEAR, Math.max(FIRST_YEAR, year + delta)));
  };

  const forkPct = pct(FORK_YEAR);

  return (
    <div className={cn(BOTTOM_BAR_PANEL, "px-4 py-3.5 sm:px-5")}>
      <div className="flex items-center gap-3 sm:gap-4">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={playing ? t("pause") : t("play")}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-sky-400 text-[#04263b] shadow-[0_0_24px_rgba(56,189,248,0.45)] transition hover:bg-sky-300 focus-visible:ring-[3px] focus-visible:ring-sky-200/60 focus-visible:outline-none"
        >
          {playing ? (
            <Pause className="size-5 fill-current" />
          ) : (
            <Play className="size-5 translate-x-[1px] fill-current" />
          )}
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={step(-1)}
            aria-label={t("stepBack")}
            className="grid size-11 place-items-center rounded-full border border-white/15 text-white/75 transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-sky-300/60 focus-visible:outline-none lg:size-8"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={step(1)}
            aria-label={t("stepForward")}
            className="grid size-11 place-items-center rounded-full border border-white/15 text-white/75 transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-sky-300/60 focus-visible:outline-none lg:size-8"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>

        <div className="min-w-0 flex-1">
        <div
          ref={trackRef}
          className="relative h-11 touch-none select-none lg:h-10"
          onPointerDown={handlePointer}
          onPointerMove={handlePointer}
        >
          {/* Rãnh quan trắc 1880 → 2025 */}
          <div
            className="absolute top-1/2 h-[5px] -translate-y-1/2 rounded-full"
            style={{
              left: 0,
              width: `${forkPct}%`,
              background:
                "linear-gradient(90deg,#38bdf8 0%,#22c55e 42%,#f59e0b 72%,#ef4444 100%)",
            }}
          />
          {/* Hai sợi kịch bản sau điểm rẽ */}
          <div
            aria-hidden
            className={cn(
              "absolute top-1/2 h-[4px] rounded-full transition-opacity duration-300",
              scenario === "ssp585" ? "opacity-100" : "opacity-40",
            )}
            style={{
              left: `${forkPct}%`,
              right: 0,
              transform: "translateY(-9px) rotate(-2.2deg)",
              transformOrigin: "left center",
              background: "linear-gradient(90deg,#f59e0b,#ef4444 55%,#dc2626)",
            }}
          />
          <div
            aria-hidden
            className={cn(
              "absolute top-1/2 h-[4px] rounded-full transition-opacity duration-300",
              scenario === "ssp126" ? "opacity-100" : "opacity-40",
            )}
            style={{
              left: `${forkPct}%`,
              right: 0,
              transform: "translateY(5px) rotate(2.2deg)",
              transformOrigin: "left center",
              background: "linear-gradient(90deg,#22c55e,rgba(34,197,94,0.45))",
            }}
          />
          {/* Điểm rẽ */}
          <div
            aria-hidden
            className="absolute top-1/2 size-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-300 bg-[#0f172a]"
            style={{ left: `${forkPct}%` }}
          />
          {/* Núm kéo */}
          <div
            aria-hidden
            className={cn(
              "absolute top-1/2 size-[19px] -translate-x-1/2 -translate-y-1/2 rounded-full border-4 bg-white shadow-[0_0_16px_rgba(56,189,248,0.7)]",
              year > FORK_YEAR && scenario === "ssp585"
                ? "border-red-400"
                : year > FORK_YEAR && scenario === "ssp126"
                  ? "border-green-400"
                  : "border-sky-400",
            )}
            style={{ left: `${pct(year)}%` }}
          />
          {/* Input trượt GIỮ NGUYÊN trần, không qua ui/slider (Medium
              #4): nó là lớp bắt chạm vô hình (opacity-0) phủ lên rãnh +
              núm VẼ TAY ở trên (điểm rẽ kịch bản, núm phát sáng) — núm
              24px của ui/slider sẽ đè lên núm vẽ tay và phá bố cục. Hộp
              chạm vẫn theo luật toàn cục input[type=range] ở globals. */}
          <input
            type="range"
            min={FIRST_YEAR}
            max={FINAL_YEAR}
            step={1}
            value={year}
            onChange={(e) => onYearChange(Number(e.target.value))}
            aria-label={t("ariaLabel")}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>

        {/* Hàng nhãn năm: cùng hộp với rãnh ở trên nên % hai bên khớp
            nhau tuyệt đối — bản trước để nhãn ở hàng riêng với lề trái
            viết tay, nhãn 2025 lệch hẳn khỏi điểm rẽ trên rãnh. */}
        <div className="relative mt-0.5 h-4 text-[11px] text-white/70">
          {LABEL_YEARS.map((y) => (
            <span
              key={y}
              className={cn(
                "absolute",
                (y === 2000 || y === 2050) && "hidden sm:block",
              )}
              style={{
                left: `${pct(y)}%`,
                transform:
                  y === FIRST_YEAR
                    ? "translateX(0)"
                    : y === FINAL_YEAR
                      ? "translateX(-100%)"
                      : "translateX(-50%)",
              }}
            >
              {y}
            </span>
          ))}
        </div>
        </div>

        <div
          className="hidden shrink-0 items-center gap-1 rounded-full border border-white/12 p-1 sm:flex"
          role="group"
          aria-label={t("speedLabel")}
        >
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSpeedChange(s)}
              aria-pressed={speed === s}
              className={cn(
                "max-lg:min-h-11 rounded-full px-2.5 py-1 text-xs font-semibold transition",
                speed === s
                  ? "bg-sky-400/25 text-sky-200"
                  : "text-white/70 hover:text-white",
              )}
            >
              {s}×
            </button>
          ))}
        </div>

        <p className="hidden max-w-[170px] shrink-0 text-[11.5px] leading-snug text-amber-300/90 lg:block">
          {t("forkNote")}
        </p>
      </div>

      <p className="mt-1 text-[11.5px] text-amber-300/90 lg:hidden">{t("forkNote")}</p>
    </div>
  );
}
