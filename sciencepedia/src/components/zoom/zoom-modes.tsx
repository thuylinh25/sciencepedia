"use client";

/**
 * Hai chế độ của trang /zoom: hành trình bốn cấp (mặc định, như cũ) và
 * thu phóng hai chiều (`?mode=dual`, link được).
 *
 * Chế độ đọc từ URL ở client sau khi gắn, không đọc `searchParams` ở
 * server: route /zoom giữ tĩnh hoàn toàn như các trang công cụ khác,
 * HTML đầu tiên luôn là hành trình. Đổi chế độ ghi URL bằng
 * `history.pushState` — không tải lại trang, nút Back của trình duyệt
 * quay lại chế độ trước qua `popstate`.
 */

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import { ZoomJourney } from "@/components/zoom/zoom-journey";
import { DualZoom } from "@/components/zoom/dual-zoom";

type ZoomMode = "journey" | "dual";

function modeFromUrl(): ZoomMode {
  return new URLSearchParams(window.location.search).get("mode") === "dual"
    ? "dual"
    : "journey";
}

export function ZoomModes() {
  const t = useTranslations("zoom");
  const [mode, setMode] = useState<ZoomMode>("journey");

  useEffect(() => {
    setMode(modeFromUrl());
    const onPop = () => setMode(modeFromUrl());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const switchMode = useCallback((next: ZoomMode) => {
    setMode(next);
    const url = new URL(window.location.href);
    if (next === "dual") url.searchParams.set("mode", "dual");
    else url.searchParams.delete("mode");
    window.history.pushState(null, "", url);
  }, []);

  const dual = mode === "dual";

  return (
    <>
      <header className="mb-5 flex flex-wrap items-end gap-x-7 gap-y-4">
        <div className="min-w-[min(100%,26rem)] flex-1">
          {dual ? (
            <>
              <p className="text-xs font-bold tracking-[0.14em] text-amber-600 uppercase dark:text-amber-300">
                {t("dual.kicker")}
              </p>
              <h1 className="font-display mt-1.5 text-4xl font-bold tracking-tight sm:text-5xl">
                {t("dual.title")}
              </h1>
              <p className="mt-2.5 max-w-2xl leading-relaxed text-muted-foreground">
                {t.rich("dual.subtitle", {
                  b: (chunks) => <b className="text-foreground">{chunks}</b>,
                })}
              </p>
            </>
          ) : (
            <>
              <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
                {t("title")}
              </h1>
              <p className="mt-2 text-muted-foreground">{t("subtitle")}</p>
            </>
          )}
        </div>

        <div
          role="group"
          aria-label={t("title")}
          className="flex w-full rounded-full border bg-muted/60 p-1 sm:w-auto"
        >
          {(
            [
              ["journey", t("dual.modeJourney")],
              ["dual", t("dual.modeDual")],
            ] as [ZoomMode, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => switchMode(value)}
              className={cn(
                "min-h-11 flex-1 rounded-full px-4 text-[13.5px] font-semibold whitespace-nowrap transition-colors sm:flex-none sm:px-5",
                mode === value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {dual ? (
        <DualZoom onShowJourney={() => switchMode("journey")} />
      ) : (
        <ZoomJourney />
      )}
    </>
  );
}
