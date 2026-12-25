"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";

import type { EarthEngine, EngineEvents } from "./earth-engine";
import { useEarthEngine, type EngineStatus } from "./use-earth-engine";

export type EngineState = { engine: EarthEngine | null; status: EngineStatus; tilesDown: boolean; retry: () => void };

/**
 * Chỗ đứng của quả cầu. Nằm riêng một component để `ContextLostGuard` dựng lại
 * được nó mà không mất chế độ, bộ lọc hay bước hành trình ở component cha.
 */
export function EarthCanvas({
  events,
  onState,
}: {
  events: Omit<EngineEvents, "onError" | "onTilesDown">;
  onState: (state: EngineState) => void;
}) {
  const t = useTranslations("earthExplorer.globe");
  const host = useRef<HTMLDivElement>(null);
  const { engine, status, tilesDown, retry } = useEarthEngine(host, events);
  useEffect(() => onState({ engine, status, tilesDown, retry }), [onState, engine, status, tilesDown, retry]);

  return (
    <div
      ref={host}
      role="application"
      aria-label={t("label")}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        const moves: Record<string, [number, number]> = {
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
          ArrowUp: [0, 1],
          ArrowDown: [0, -1],
        };
        const move = moves[event.key];
        if (move) engine?.nudge(...move);
        else if (event.key === "+" || event.key === "=") engine?.zoom(0.7);
        else if (event.key === "-") engine?.zoom(1.4);
        else return;
        event.preventDefault();
      }}
      className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-stage-accent focus-visible:ring-inset"
    />
  );
}
