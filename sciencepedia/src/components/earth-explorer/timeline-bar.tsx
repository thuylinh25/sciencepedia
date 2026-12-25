"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";

import { getLayer } from "@/lib/earth-explorer/layers";
import { clampDate, shiftDate, type Scene } from "@/lib/earth-explorer/scene";
import { Slider } from "@/components/ui/slider";
import { StageIconButton } from "@/components/tools/shell-kit";
import { cn } from "@/lib/utils";
import { GLASS } from "./ui";
import type { LayerView } from "./use-earth-scene";

/**
 * Thanh thời gian. Chỉ hiện với lớp THẬT SỰ có chuỗi: theo năm (kéo + tự
 * chạy) hoặc theo ngày/tháng từ mốc đầu tới ngày mới nhất GIBS đang có.
 */
export function TimelineBar({
  layer,
  scene,
  onScene,
  className,
}: {
  layer: LayerView | null;
  scene: Scene;
  onScene: (patch: Partial<Scene>) => void;
  className?: string;
}) {
  const dates = layer ? getLayer(layer.id).dates : null;
  if (!layer || !dates) return null;
  if (dates.type === "years") {
    return (
      <YearBar
        key={layer.id}
        from={dates.from}
        to={dates.to}
        year={scene.year ?? dates.to}
        // Lưới GISTEMP có sẵn trong máy; lớp ô ảnh cần thời gian tải mỗi năm.
        pace={layer.id === "gistemp" ? 260 : 2200}
        onYear={(year) => onScene({ year })}
        className={className}
      />
    );
  }
  if (dates.type === "latest") {
    return (
      <DateBar
        layer={layer}
        min={dates.min}
        step={dates.step}
        onDate={(date) => onScene({ date })}
        className={className}
      />
    );
  }
  return null;
}

function YearBar({
  from,
  to,
  year,
  pace,
  onYear,
  className,
}: {
  from: number;
  to: number;
  year: number;
  pace: number;
  onYear: (year: number) => void;
  className?: string;
}) {
  const t = useTranslations("earthExplorer.timeline");
  const [playing, setPlaying] = useState(false);
  const latest = useRef({ year, onYear });
  useEffect(() => {
    latest.current = { year, onYear };
  });

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const next = latest.current.year + 1;
      if (next > to) setPlaying(false);
      else latest.current.onYear(next);
    }, pace);
    return () => window.clearInterval(timer);
  }, [playing, pace, to]);

  return (
    <div className={cn(GLASS, "flex items-center gap-3 px-3 py-2", className)}>
      <StageIconButton
        label={t(playing ? "pause" : "play")}
        onClick={() => {
          if (!playing && year >= to) onYear(from);
          setPlaying((on) => !on);
        }}
      >
        {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
      </StageIconButton>
      <span className="hidden text-meta text-white/70 tabular-nums sm:inline">{from}</span>
      <Slider
        aria-label={t("year")}
        min={from}
        max={to}
        value={year}
        onChange={(event) => {
          setPlaying(false);
          onYear(Number(event.target.value));
        }}
        className="min-w-0 flex-1 accent-stage-accent"
      />
      <span className="hidden text-meta text-white/70 tabular-nums sm:inline">{to}</span>
      <output className="w-12 text-right text-lg font-bold tabular-nums">{year}</output>
    </div>
  );
}

function DateBar({
  layer,
  min,
  step,
  onDate,
  className,
}: {
  layer: LayerView;
  min: string;
  step: "day" | "month";
  onDate: (date: string | null) => void;
  className?: string;
}) {
  const t = useTranslations("earthExplorer.timeline");
  const { date, latest, dateError, retryDate } = layer;

  if (dateError) {
    return (
      <div role="alert" className={cn(GLASS, "flex items-center gap-3 px-4 py-2 text-xs", className)}>
        {t("dateError")}
        <button type="button" onClick={retryDate} className="min-h-11 shrink-0 font-semibold text-stage-accent lg:min-h-9">
          {t("retry")}
        </button>
      </div>
    );
  }
  if (!date || !latest) {
    return (
      <p role="status" className={cn(GLASS, "px-4 py-3 text-xs text-white/75", className)}>
        {t("asking")}
      </p>
    );
  }
  const go = (next: string) => {
    const value = clampDate(next, min, latest);
    onDate(value === latest ? null : value);
  };
  return (
    <div className={cn(GLASS, "flex items-center justify-center gap-2 px-3 py-2", className)}>
      <StageIconButton label={t("earlier")} disabled={date <= min} onClick={() => go(shiftDate(date, step, -1))}>
        <ChevronLeft className="size-4" aria-hidden />
      </StageIconButton>
      <input
        type={step === "month" ? "month" : "date"}
        aria-label={t("date")}
        min={step === "month" ? min.slice(0, 7) : min}
        max={step === "month" ? latest.slice(0, 7) : latest}
        // Không kiểm soát: đang gõ dở năm "0002" mà bị ép về mốc đầu thì
        // không ai gõ xong được ngày.
        key={date}
        defaultValue={step === "month" ? date.slice(0, 7) : date}
        onChange={(event) => {
          const { value } = event.target;
          const iso = step === "month" ? `${value}-01` : value;
          if (/^\d{4}-\d{2}-\d{2}$/.test(iso) && iso >= min && iso <= latest) go(iso);
        }}
        className="h-11 min-w-0 rounded-xl border border-white/15 bg-stage-bar px-2 text-base text-white tabular-nums [color-scheme:dark] focus-visible:outline-2 focus-visible:outline-white/70 lg:h-9 lg:text-sm"
      />
      <StageIconButton label={t("later")} disabled={date >= latest} onClick={() => go(shiftDate(date, step, 1))}>
        <ChevronRight className="size-4" aria-hidden />
      </StageIconButton>
      <button
        type="button"
        disabled={date === latest}
        onClick={() => onDate(null)}
        className="min-h-11 rounded-full px-3 text-xs font-semibold text-stage-accent hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white/70 disabled:text-white/70 lg:min-h-9"
      >
        {t("latest")}
      </button>
    </div>
  );
}
