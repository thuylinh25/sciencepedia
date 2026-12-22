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
import { glassPillClass } from "@/components/immersive/immersive-chrome";
import { StageFrame } from "@/components/immersive/stage-frame";
import { ZoomJourney } from "@/components/zoom/zoom-journey";
import { DualZoom } from "@/components/zoom/dual-zoom";
import { ToolBreadcrumb } from "@/components/tools/tool-breadcrumb";

type ZoomMode = "journey" | "dual";

function modeFromUrl(): ZoomMode {
  return new URLSearchParams(window.location.search).get("mode") === "dual"
    ? "dual"
    : "journey";
}

export function ZoomModes() {
  const t = useTranslations("zoom");
  /* `null` cho tới khi đọc xong URL ở client: HTML tĩnh luôn là hành
     trình, nên mở thẳng ?mode=dual trước đây chớp tiêu đề hành trình
     một nhịp. Nay sân khấu tối trống trong nhịp đó — không tiêu đề
     sai, và chiều cao giữ nguyên công thức tràn viền nên không nhảy
     bố cục khi chế độ thật hiện ra. */
  const [mode, setMode] = useState<ZoomMode | null>(null);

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

  /* Pill chuyển chế độ kính nổi góc trên-phải, dùng chung hình học
     sân khấu cho cả hai chế độ: hành trình tràn viền sát mép (pill
     phủ trên cảnh), hai chiều giữ panel điều khiển/slider/hồ sơ
     trong container như bản vừa nâng cấp PR #391 — phủ panel lên hai
     khung cảnh sẽ che ảnh và bẫy cuộn, nên hai chiều chỉ nhận pill
     nổi + tiêu đề trong container, không đổi nội thất. */
  const modePills = (
    <div
      role="group"
      aria-label={t("title")}
      className={cn(
        glassPillClass,
        "absolute top-3 right-3 z-30 sm:top-4 sm:right-4",
      )}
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
            "inline-flex h-11 items-center rounded-full px-3.5 text-panel font-semibold whitespace-nowrap transition-colors sm:px-4",
            mode === value
              ? "bg-white text-stage-panel"
              : "text-white/75 hover:bg-white/10 hover:text-white",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );

  if (mode === null) {
    return (
      <StageFrame aria-hidden className="bg-stage-abyss" />
    );
  }

  return (
    <div className="relative">
      {modePills}

      {dual ? (
        <div className="container-page py-8">
          <ToolBreadcrumb href="/zoom" className="mb-4 pt-12 sm:pt-0" />
          <header className="mb-5 sm:pr-72">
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
          </header>

          <DualZoom onShowJourney={() => switchMode("journey")} />
        </div>
      ) : (
        <>
          {/* Tiêu đề nhìn thấy của hành trình là thẻ chú thích cấp
              trong sân khấu; h1 thật rút thành sr-only như Hệ Mặt
              Trời/Bản đồ không gian. */}
          <h1 className="sr-only">{t("title")}</h1>
          <ZoomJourney />
        </>
      )}
    </div>
  );
}
