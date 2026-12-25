"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { MoveHorizontal } from "lucide-react";

import { COMPARES, type CompareId } from "@/lib/earth-explorer/scene";
import { useEarthFormat } from "./format";

/** Vạch trước/sau: kéo ngang, hoặc phím mũi tên khi đang focus. */
export function CompareHandle({
  id,
  split,
  onSplit,
}: {
  id: CompareId;
  split: number;
  onSplit: (value: number) => void;
}) {
  const t = useTranslations("earthExplorer.compare");
  const { day } = useEarthFormat();
  const root = useRef<HTMLDivElement>(null);
  const { before, after } = COMPARES[id];
  const label = (date: string) => (id === "cityLights" ? date.slice(0, 4) : day(date));
  const clamp = (value: number) => Math.max(0.04, Math.min(0.96, value));
  return (
    <div ref={root} className="pointer-events-none absolute inset-0 z-stage">
      <div className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white/85" style={{ left: `${split * 100}%` }}>
        <span className="absolute top-1/3 right-3 rounded-full bg-black/65 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white tabular-nums">
          {label(before.date)}
        </span>
        <span className="absolute top-1/3 left-3 rounded-full bg-black/65 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white tabular-nums">
          {label(after.date)}
        </span>
        <div
          role="slider"
          tabIndex={0}
          aria-label={t("handle")}
          aria-valuemin={4}
          aria-valuemax={96}
          aria-valuenow={Math.round(split * 100)}
          onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
          onPointerMove={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId) || !root.current) return;
            const rect = root.current.getBoundingClientRect();
            onSplit(clamp((event.clientX - rect.left) / rect.width));
          }}
          onKeyDown={(event) => {
            const step = event.key === "ArrowLeft" ? -0.03 : event.key === "ArrowRight" ? 0.03 : 0;
            if (!step) return;
            event.preventDefault();
            onSplit(clamp(split + step));
          }}
          className="pointer-events-auto absolute top-1/2 left-1/2 grid size-12 -translate-1/2 cursor-ew-resize touch-none place-items-center rounded-full border border-white/70 bg-black/70 text-white shadow-floating focus-visible:outline-2 focus-visible:outline-stage-accent"
        >
          <MoveHorizontal className="size-5" aria-hidden />
        </div>
      </div>
    </div>
  );
}
