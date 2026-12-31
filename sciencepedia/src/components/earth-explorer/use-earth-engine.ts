"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";
import { useLowPower } from "@/lib/hooks/use-low-power";
import { loadCesium } from "@/lib/earth-explorer/cesium-loader";
import { loadStars } from "@/lib/earth-explorer/datasets";
import { EarthEngine, type EngineEvents } from "./earth-engine";

export type EngineStatus = "loading" | "ready" | "error";

/**
 * Vòng đời của MỘT engine: nạp Cesium, dựng, tạm dừng khi khuất, huỷ sạch.
 *
 * Mất WebGL context: Cesium không dựng lại tài nguyên GPU khi trình duyệt trả
 * context về, nên nghe `webglcontextrestored` và dựng engine mới (`epoch`).
 */
export function useEarthEngine(
  hostRef: RefObject<HTMLDivElement | null>,
  events: Omit<EngineEvents, "onError" | "onTilesDown">,
) {
  const reducedMotion = usePrefersReducedMotion();
  const lowPower = useLowPower();
  const [engine, setEngine] = useState<EarthEngine | null>(null);
  const [status, setStatus] = useState<EngineStatus>("loading");
  const [epoch, setEpoch] = useState(0);
  const [tilesDown, setTilesDown] = useState(false);
  const eventsRef = useRef(events);
  useEffect(() => {
    eventsRef.current = events;
  });

  const retry = useCallback(() => setEpoch((n) => n + 1), []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let live: EarthEngine | null = null;
    let cancelled = false;
    const cleanups: (() => void)[] = [];
    setStatus("loading");
    setTilesDown(false);

    loadCesium()
      .then((C) => {
        if (cancelled) return;
        const built = new EarthEngine(
          C,
          host,
          {
            onPick: (pick) => eventsRef.current.onPick(pick),
            onMarker: (id) => eventsRef.current.onMarker(id),
            onHover: (at) => eventsRef.current.onHover(at),
            onProgress: (n) => eventsRef.current.onProgress(n),
            onSpinStop: () => eventsRef.current.onSpinStop(),
            onNear: (near) => eventsRef.current.onNear(near),
            onError: () => setStatus("error"),
            onTilesDown: setTilesDown,
          },
          { lowPower, reducedMotion },
        );
        live = built;

        const canvas = host.querySelector("canvas");
        const rebuild = () => setEpoch((n) => n + 1);
        canvas?.addEventListener("webglcontextrestored", rebuild);
        cleanups.push(() => canvas?.removeEventListener("webglcontextrestored", rebuild));

        const resize = new ResizeObserver(() => built.resize());
        resize.observe(host);
        let onScreen = true;
        const sync = () => built.setVisible(onScreen && !document.hidden);
        const seen = new IntersectionObserver(([entry]) => {
          onScreen = entry.isIntersecting;
          sync();
        });
        seen.observe(host);
        document.addEventListener("visibilitychange", sync);
        cleanups.push(
          () => resize.disconnect(),
          () => seen.disconnect(),
          () => document.removeEventListener("visibilitychange", sync),
        );
        // Chỉ là phông nền: hỏng thì để trời đen, không báo lỗi.
        loadStars().then(
          (stars) => !cancelled && built.setStars(stars),
          () => {},
        );
        setEngine(built);
        setStatus("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error("[earth-explorer]", error);
        setStatus("error");
      });

    return () => {
      cancelled = true;
      for (const run of cleanups) run();
      live?.destroy();
      setEngine(null);
    };
  }, [hostRef, epoch, lowPower, reducedMotion]);

  return { engine, status, tilesDown, retry };
}
