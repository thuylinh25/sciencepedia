"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import * as THREE from "three";

import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { assetUrl } from "@/lib/asset";
import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";
import type { CellType } from "@/lib/cell/cell-types";
import {
  BACKBONE_COLOR,
  BASE_COLORS,
  BASE_INFO,
  DNA_UI,
  HBOND_COLOR,
  HOTSPOTS,
  INTRO_STEPS,
  QUICK_FACTS,
  baseAt,
  focusBoundsKey,
  pairHbondCount,
  partnerOf,
  type BaseLetter,
  type DnaFocus,
  type Hotspot,
} from "@/lib/cell/dna-experience";
import { Button } from "@/components/ui/button";
import { ModelLoaderOverlay } from "@/components/model-viewer/model-viewer-shell";
import { cn } from "@/lib/utils";
import { DnaPanel } from "./dna-panel";
import { DnaModelDetails } from "./dna-model-details";
import { DnaModeSwitch, type DnaMode } from "./dna-mode-switch";
import { GeneExperience } from "./gene-experience";

/**
 * Màn chờ khi chunk cảnh 3D đang tải: dùng đúng lớp phủ tải của trang
 * mô hình (khung xương + nhãn) với cùng nhãn `loadingModel` (namespace
 * `cellType`) mà trải nghiệm đã dùng cho lớp phủ trong khung, thay cho
 * spinner + "…" tự chế trước đây (audit H-8). Cần là component riêng vì
 * nhãn lấy qua hook bản địa hoá.
 */
function SceneLoadingFallback() {
  const t = useTranslations("cellType");
  return <ModelLoaderOverlay label={t("loadingModel")} />;
}

const DnaScene = dynamic(
  () => import("./dna-scene").then((mod) => mod.DnaScene),
  {
    ssr: false,
    loading: () => <SceneLoadingFallback />,
  },
);

const INTRO_SEEN_KEY = "dna-intro-seen-v1";

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl") || canvas.getContext("experimental-webgl")),
    );
  } catch {
    return false;
  }
}

type SelectedBase = { strand: 1 | 2; position: number };

/**
 * Trải nghiệm DNA tương tác (chỉ trang /micro-world/dna): nút Bắt đầu
 * khám phá + 4 hotspot neo vào hình học thật, bấm từng base (kéo theo
 * base bắt cặp), chú thích màu A/T/G/C thường trực, góc nhìn đặt sẵn,
 * công tắc hiển thị, panel 4 tab, thẻ số liệu nhanh, dãy Khám phá tiếp
 * và intro điện ảnh lần đầu (Tế bào → Nhân → Nucleosome → DNA).
 */
export function DnaExperience({ type }: { type: CellType }) {
  const t = useTranslations("cellType");
  const locale = useLocale() as Locale;
  const en = locale === "en";
  const txt = useCallback(
    (f: { vi: string; en: string }) => (en ? f.en : f.vi),
    [en],
  );

  // Chế độ của trang: "dna" (trải nghiệm 3D mặc định) | "gene" (sơ đồ
  // gen + ví dụ HBB). Trang được TĨNH hoá (SSG) nên KHÔNG đọc
  // searchParams phía server và không dùng useSearchParams (sẽ làm mất
  // SSG): tham số `mode` được đọc phía client trong effect dưới đây —
  // cùng khuôn với các khởi tạo chỉ-client sẵn có (kiểm tra WebGL,
  // localStorage của intro).
  const [mode, setMode] = useState<"dna" | "gene">("dna");

  useEffect(() => {
    const read = () =>
      setMode(
        new URLSearchParams(window.location.search).get("mode") === "gen"
          ? "gene"
          : "dna",
      );
    read();
    // Nút Back/Forward của trình duyệt cũng phải đổi đúng chế độ.
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  const selectMode = useCallback((m: DnaMode) => {
    if (m === "chromosome") return; // tab này là liên kết, không vào đây
    const next = m === "gene" ? "gene" : "dna";
    setMode(next);
    // Đồng bộ URL không tải lại trang để liên kết ?mode=gen vẫn chia sẻ được.
    window.history.pushState(
      null,
      "",
      next === "gene" ? "?mode=gen" : window.location.pathname,
    );
  }, []);

  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [started, setStarted] = useState(false);
  const [explored, setExplored] = useState<ReadonlySet<string>>(new Set());
  const [focus, setFocus] = useState<DnaFocus | null>(null);
  const [activeHotspot, setActiveHotspot] = useState<Hotspot | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [showBases, setShowBases] = useState(true);
  const [showBackbone, setShowBackbone] = useState(true);
  const [showHbonds, setShowHbonds] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [homeSignal, setHomeSignal] = useState(0);
  const [preset, setPreset] = useState<{ dir: THREE.Vector3; nonce: number } | null>(null);
  const [exploreSignal, setExploreSignal] = useState(0);
  const reducedMotion = usePrefersReducedMotion();

  // Intro: 'unknown' (chưa đọc localStorage) | 'playing' | 'off'
  const [introPhase, setIntroPhase] = useState<"unknown" | "playing" | "off">("unknown");
  const [introStep, setIntroStep] = useState(0);
  const introTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setWebgl(supportsWebGL());
  }, []);

  useEffect(() => {
    if (introPhase !== "unknown") return;
    let seen = false;
    try {
      seen = window.localStorage.getItem(INTRO_SEEN_KEY) === "1";
    } catch {
      seen = true;
    }
    // Hạ cánh thẳng vào chế độ Gen (?mode=gen) thì intro điện ảnh của
    // chế độ Chuỗi ADN KHÔNG chạy — người đọc đến vì gen, không vì 3D.
    const geneLanding =
      new URLSearchParams(window.location.search).get("mode") === "gen";
    if (seen || reducedMotion || geneLanding) {
      setIntroPhase("off");
    } else {
      setIntroPhase("playing");
      setIntroStep(0);
    }
  }, [introPhase, reducedMotion]);

  const endIntro = useCallback(() => {
    if (introTimer.current) clearTimeout(introTimer.current);
    try {
      window.localStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch {
      /* private mode — intro sẽ hiện lại lần sau, chấp nhận được */
    }
    setIntroPhase("off");
    setHomeSignal((n) => n + 1);
  }, []);

  // Nhịp intro chỉ tính giờ SAU KHI mô hình của nhịp đã nạp xong (scene
  // báo qua onIntroReady) — chú thích không chạy trước hình trên máy
  // chậm. Trần chờ 6 giây: mô hình lỗi thì intro vẫn đi tiếp.
  const [introReady, setIntroReady] = useState(false);
  useEffect(() => {
    setIntroReady(false);
  }, [introStep, introPhase]);
  useEffect(() => {
    if (introPhase !== "playing") return;
    const advance = () => {
      if (introStep + 1 < INTRO_STEPS.length) {
        setIntroStep(introStep + 1);
      } else {
        endIntro();
      }
    };
    if (introReady) {
      introTimer.current = setTimeout(advance, INTRO_STEPS[introStep].ms + 700);
    } else {
      introTimer.current = setTimeout(advance, 6000);
    }
    return () => {
      if (introTimer.current) clearTimeout(introTimer.current);
    };
  }, [introPhase, introStep, introReady, endIntro]);

  const replayIntro = () => {
    setFocus(null);
    setActiveHotspot(null);
    setIntroStep(0);
    setIntroPhase("playing");
  };

  const selectedBase: SelectedBase | null = useMemo(
    () =>
      focus?.kind === "base"
        ? { strand: focus.strand, position: focus.position }
        : null,
    [focus],
  );

  const openHotspot = useCallback(
    (h: Hotspot, countAsExplored = true) => {
      setActiveHotspot(h);
      setFocus(h.focus);
      if (countAsExplored) {
        setExplored((prev) => new Set(prev).add(h.id));
      }
    },
    [],
  );

  const startExploring = () => {
    setStarted(true);
    setExploreSignal((n) => n + 1);
    const first = HOTSPOTS[0];
    if (!explored.has(first.id)) openHotspot(first);
  };

  const exitExploring = () => {
    setStarted(false);
    setActiveHotspot(null);
    setFocus(null);
    setHomeSignal((n) => n + 1);
  };

  const clearSelection = useCallback(() => {
    setFocus(null);
    setActiveHotspot(null);
  }, []);

  const handlePickMesh = useCallback(
    (key: string) => {
      const m = /^s([12])-(\d+)$/.exec(key);
      if (m) {
        setActiveHotspot(null);
        setFocus({
          kind: "base",
          strand: Number(m[1]) as 1 | 2,
          position: Number(m[2]),
        });
        return;
      }
      if (key === "backbone" || key === "hbonds") {
        const h = HOTSPOTS.find((x) => x.id === key);
        if (h) openHotspot(h);
      }
    },
    [openHotspot],
  );

  const handleFocus = useCallback(
    (f: DnaFocus | null) => {
      setFocus(f);
      setActiveHotspot(null);
      if (f?.kind === "backbone" || f?.kind === "hbonds") {
        const h = HOTSPOTS.find((x) => x.id === f.kind);
        setActiveHotspot(h ?? null);
        if (h) setExplored((prev) => new Set(prev).add(h.id));
      }
    },
    [],
  );

  const resetView = () => {
    clearSelection();
    setHomeSignal((n) => n + 1);
  };

  const presetNonce = useRef(0);
  const applyPreset = (dir: [number, number, number]) => {
    presetNonce.current += 1;
    setPreset({
      dir: new THREE.Vector3(...dir).normalize(),
      nonce: presetNonce.current,
    });
  };

  const inIntro = introPhase === "playing";
  const focusKey = focus ? focusBoundsKey(focus) : null;

  // ---- Thẻ chi tiết (hotspot hoặc base) — dùng cho cả ô nổi trong khung
  // (desktop) lẫn ô dưới khung (mobile) ----
  const detailCard = (() => {
    if (selectedBase) {
      const letter = baseAt(selectedBase.strand, selectedBase.position);
      const info = BASE_INFO[letter];
      const partner = partnerOf(selectedBase.strand, selectedBase.position);
      const partnerLetter = baseAt(partner.strand, partner.position);
      const pairIndex =
        selectedBase.strand === 1 ? selectedBase.position : 13 - selectedBase.position;
      return (
        <div>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                className="grid size-11 place-items-center rounded-xl text-xl font-bold text-slate-950"
                style={{ backgroundColor: BASE_COLORS[letter] }}
              >
                {letter}
              </span>
              <div>
                <h3 className="font-display text-base font-bold">
                  {txt(DNA_UI.baseCardTitle)} {txt(info.name)}
                </h3>
                <p className="text-xs text-white/70">{txt(info.kind)}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={clearSelection}
              aria-label={t("closeDetail")}
              className="rounded-full p-1 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-white/85">{txt(info.note)}</p>
          <p className="mt-2.5 inline-flex flex-wrap items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium">
            {txt(DNA_UI.pair)} {pairIndex} · {txt(DNA_UI.strand)}{" "}
            {selectedBase.strand}, {txt(DNA_UI.position).toLowerCase()}{" "}
            {selectedBase.position} · {letter} {txt(DNA_UI.pairsWith)}{" "}
            {partnerLetter} — {pairHbondCount(letter)} {txt(DNA_UI.hbondRule)}
          </p>
        </div>
      );
    }
    if (activeHotspot) {
      const h = activeHotspot;
      const idx = HOTSPOTS.findIndex((x) => x.id === h.id);
      return (
        <div>
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-base font-bold">
              <span className="mr-2 inline-grid size-6 place-items-center rounded-full bg-amber-400 text-xs font-bold text-slate-950 align-middle">
                {idx + 1}
              </span>
              {txt(h.title)}
            </h3>
            <button
              type="button"
              onClick={clearSelection}
              aria-label={t("closeDetail")}
              className="rounded-full p-1 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-white/85">{txt(h.body)}</p>
          {h.id === "bases" && (
            <p className="mt-2.5 flex flex-wrap gap-1.5 text-xs font-medium">
              <span className="rounded-full bg-white/10 px-2.5 py-1">
                A ↔ T · 2 {txt(DNA_UI.hbondRule)}
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-1">
                G ↔ C · 3 {txt(DNA_UI.hbondRule)}
              </span>
            </p>
          )}
        </div>
      );
    }
    return null;
  })();

  const toggleChip = (
    label: string,
    on: boolean,
    set: (v: boolean) => void,
    color?: string,
  ) => (
    <button
      key={label}
      type="button"
      aria-pressed={on}
      onClick={() => set(!on)}
      className={cn(
        "flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-medium backdrop-blur transition-all",
        on
          ? "border-white/50 bg-white/15 text-white"
          : "border-white/15 bg-slate-950/60 text-white/70",
      )}
    >
      {color && (
        <span
          className="size-2.5 rounded-full"
          style={{ backgroundColor: color, opacity: on ? 1 : 0.35 }}
        />
      )}
      {label}
    </button>
  );

  // ---- Dải Khám phá tiếp — dùng cho cả hai chế độ; thẻ của chế độ
  // đang mở mang nhãn “Bạn đang ở đây”, thẻ còn lại là liên kết ----
  const exploreNext = (current: "dna" | "gene") => (
    <section className="mt-10">
      <h2 className="font-display text-2xl font-bold tracking-tight">
        {txt(DNA_UI.exploreNextTitle)}
      </h2>
      <div className="mt-4 flex gap-3 overflow-x-auto pb-2 lg:grid lg:grid-cols-5 lg:overflow-visible">
        {current === "dna" ? (
          <div className="w-44 shrink-0 rounded-3xl border border-amber-300/50 bg-amber-400/10 p-4 lg:w-auto">
            <p className="text-label font-semibold tracking-wider text-amber-300 uppercase">
              {txt(DNA_UI.youAreHere)}
            </p>
            <p className="mt-1.5 font-display text-lg font-bold">DNA</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {en ? "The double helix carrying the code" : "Chuỗi xoắn kép mang mã di truyền"}
            </p>
          </div>
        ) : (
          <Link
            href="/micro-world/dna"
            className="group w-44 shrink-0 rounded-3xl border p-4 transition-colors hover:bg-white/[0.05] lg:w-auto"
          >
            <p className="font-display text-lg font-bold group-hover:underline">DNA</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {en ? "The double helix carrying the code" : "Chuỗi xoắn kép mang mã di truyền"}
            </p>
          </Link>
        )}
        {current === "gene" ? (
          <div className="w-44 shrink-0 rounded-3xl border border-amber-300/50 bg-amber-400/10 p-4 lg:w-auto">
            <p className="text-label font-semibold tracking-wider text-amber-300 uppercase">
              {txt(DNA_UI.youAreHere)}
            </p>
            <p className="mt-1.5 font-display text-lg font-bold">
              {en ? "Gene" : "Gen"}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {en
                ? "A gene diagram + the real HBB example — you are in Gene mode"
                : "Sơ đồ một gen + ví dụ thật HBB — bạn đang ở chế độ Gen"}
            </p>
          </div>
        ) : (
          <Link
            href="/micro-world/dna?mode=gen"
            className="group w-44 shrink-0 rounded-3xl border p-4 transition-colors hover:bg-white/[0.05] lg:w-auto"
          >
            <p className="font-display text-lg font-bold group-hover:underline">
              {en ? "Gene" : "Gen"}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {en
                ? "A gene diagram + the real HBB example — opens Gene mode on this page (the glossary entry lives there too)"
                : "Sơ đồ một gen + ví dụ thật HBB — mở chế độ Gen ngay trên trang này (mục thuật ngữ “gen” cũng nằm trong đó)"}
            </p>
          </Link>
        )}
        <Link
          href="/micro-world/chromosome"
          className="group w-44 shrink-0 rounded-3xl border p-4 transition-colors hover:bg-white/[0.05] lg:w-auto"
        >
          <p className="font-display text-lg font-bold group-hover:underline">
            {en ? "Chromosome" : "Nhiễm sắc thể"}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {en
              ? "How DNA is packed through 5 levels — the packing journey"
              : "DNA được gói gọn qua 5 cấp — hành trình cuốn gói"}
          </p>
        </Link>
        <Link
          href="/animal-cell"
          className="group w-44 shrink-0 rounded-3xl border p-4 transition-colors hover:bg-white/[0.05] lg:w-auto"
        >
          <p className="font-display text-lg font-bold group-hover:underline">
            {en ? "Cell nucleus" : "Nhân tế bào"}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {en
              ? "The “library” holding the DNA — inside the Animal Cell page"
              : "“Thư viện” chứa DNA — trong trang Tế bào động vật"}
          </p>
        </Link>
        <Link
          href="/animal-cell"
          className="group w-44 shrink-0 rounded-3xl border p-4 transition-colors hover:bg-white/[0.05] lg:w-auto"
        >
          <p className="font-display text-lg font-bold group-hover:underline">
            {en ? "Cell" : "Tế bào"}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {en
              ? "Animal Cell 3D — every organelle clickable"
              : "Tế bào động vật 3D — bấm được từng bào quan"}
          </p>
        </Link>
      </div>
    </section>
  );

  return (
    <div>
      {/* Hàng chuyển chế độ dùng chung của cụm DNA: [Chuỗi ADN] [Gen]
          [Nhiễm sắc thể] — hai tab đầu chuyển chế độ ngay trong trang
          (onSelect), tab Nhiễm sắc thể sang trang trải nghiệm riêng. */}
      <DnaModeSwitch active={mode} onSelect={selectMode} />

      {mode === "gene" ? (
        <>
          <GeneExperience />
          {exploreNext("gene")}
        </>
      ) : (
        <>

      {/* Hàng nút Bắt đầu khám phá — ngay dưới tiêu đề trang */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {!started ? (
          <>
            <button
              type="button"
              onClick={startExploring}
              className="group inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-400 to-rose-400 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-[0_8px_30px_rgba(251,191,36,0.35)] transition-transform hover:scale-[1.03]"
            >
              <Sparkles className="size-4" />
              {txt(DNA_UI.startExploring)}
            </button>
            <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
              {txt(DNA_UI.startHint)}
            </p>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-amber-400/10 px-3.5 py-2 text-xs font-medium text-amber-200">
              {txt(DNA_UI.exploredCount)} {explored.size}/4 {txt(DNA_UI.explorePoints)}
            </span>
            <button
              type="button"
              onClick={exitExploring}
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors hover:border-foreground/40"
            >
              <X className="size-3.5" />
              {txt(DNA_UI.exitExplore)}
            </button>
            <span className="text-xs text-muted-foreground">{txt(DNA_UI.dragHint)}</span>
          </>
        )}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/micro-world">
            <ArrowLeft className="size-4" />
            {t("backToHub")}
          </Link>
        </Button>
        <div className="ms-auto flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={replayIntro}
            title={txt(DNA_UI.replayIntro)}
          >
            <Play className="size-4" />
            {txt(DNA_UI.replayIntro)}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAutoRotate((v) => !v)}
            aria-pressed={autoRotate}
          >
            {autoRotate ? <Pause className="size-4" /> : <Play className="size-4" />}
            {t("autoRotate")}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={resetView}>
            <RotateCcw className="size-4" />
            {t("resetView")}
          </Button>
        </div>
      </div>

      <div className="lg:flex lg:items-stretch lg:gap-4">
        <div className="relative h-[62vh] min-h-[420px] flex-1 overflow-hidden rounded-3xl border bg-[#030817] lg:h-[640px]">
          {webgl === false ? (
            <div className="grid h-full place-items-center px-6 text-center text-sm text-white/70">
              {t("webglUnsupported")}
            </div>
          ) : webgl ? (
            <>
              <DnaScene
                mode={inIntro ? "intro" : "main"}
                introStep={introStep}
                dnaUrl={assetUrl(type.model)}
                focus={focus}
                focusKey={focusKey}
                showBases={showBases}
                showBackbone={showBackbone}
                showHbonds={showHbonds}
                autoRotate={autoRotate && !reducedMotion}
                homeSignal={homeSignal}
                preset={preset}
                exploreSignal={exploreSignal}
                started={started}
                labelsOn={showLabels}
                activeHotspotId={activeHotspot?.id ?? null}
                locale={locale}
                onPickMesh={handlePickMesh}
                onClearFocus={clearSelection}
                onHotspot={(h) => openHotspot(h)}
                onIntroReady={() => setIntroReady(true)}
              />
              <ModelLoaderOverlay label={t("loadingModel")} />

              {/* Chú thích màu thường trực */}
              {!inIntro && (
                <div className="absolute top-3 left-3 z-40 rounded-2xl border border-white/12 bg-slate-950/70 px-3 py-2.5 backdrop-blur">
                  <p className="hidden text-[10px] font-semibold tracking-wider text-white/70 uppercase sm:block">
                    {txt(DNA_UI.legend)}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2.5">
                    {(Object.keys(BASE_COLORS) as BaseLetter[]).map((letter) => (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => handleFocus({ kind: "type", letter })}
                        className="flex items-center gap-1 text-xs font-bold text-white/90 transition-transform hover:scale-110"
                        aria-label={`Base ${letter}`}
                      >
                        <span
                          className="size-3 rounded-full"
                          style={{ backgroundColor: BASE_COLORS[letter] }}
                        />
                        {letter}
                      </button>
                    ))}
                  </div>
                  <div className="mt-1.5 hidden items-center gap-2.5 text-[10px] text-white/70 sm:flex">
                    <span className="flex items-center gap-1">
                      <span className="size-2.5 rounded-full" style={{ backgroundColor: BACKBONE_COLOR }} />
                      {txt(DNA_UI.toggleBackbone)}
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="size-2.5 rounded-full" style={{ backgroundColor: HBOND_COLOR }} />
                      H
                    </span>
                  </div>
                </div>
              )}

              {/* Góc nhìn đặt sẵn */}
              {!inIntro && (
                <div className="absolute top-3 right-3 z-40 flex flex-col items-end gap-1.5">
                  <span className="hidden px-1 text-right text-[10px] font-semibold tracking-wider text-white/70 uppercase sm:block">
                    {txt(DNA_UI.presets)}
                  </span>
                  {(
                    [
                      [txt(DNA_UI.presetFront), [0, 0.18, 1]],
                      [txt(DNA_UI.presetSide), [1, 0.18, 0]],
                      [txt(DNA_UI.presetTop), [0.3, 1, 0.3]],
                    ] as [string, [number, number, number]][]
                  ).map(([label, dir]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => applyPreset(dir)}
                      className="rounded-full border border-white/15 bg-slate-950/70 px-2.5 py-1 text-[10px] font-medium text-white/85 backdrop-blur transition-colors hover:border-amber-200/60 hover:text-white sm:px-3 sm:py-1.5 sm:text-[11px]"
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={resetView}
                    className="rounded-full border border-white/15 bg-slate-950/70 px-2.5 py-1 text-[10px] font-medium text-white/85 backdrop-blur transition-colors hover:border-amber-200/60 hover:text-white sm:px-3 sm:py-1.5 sm:text-[11px]"
                  >
                    ⟲ {t("resetView")}
                  </button>
                </div>
              )}

              {/* Công tắc hiển thị */}
              {!inIntro && (
                <div className="absolute bottom-3 left-3 z-40 flex max-w-[calc(100%-24px)] flex-wrap gap-1.5">
                  {toggleChip(txt(DNA_UI.toggleLabels), showLabels, setShowLabels)}
                  {toggleChip(txt(DNA_UI.toggleBases), showBases, setShowBases)}
                  {toggleChip(txt(DNA_UI.toggleBackbone), showBackbone, setShowBackbone, BACKBONE_COLOR)}
                  {toggleChip(txt(DNA_UI.toggleHbonds), showHbonds, setShowHbonds, HBOND_COLOR)}
                </div>
              )}

              {/* Thẻ chi tiết nổi trong khung (desktop) */}
              {!inIntro && detailCard && (
                <div className="absolute right-3 bottom-3 z-40 hidden w-[340px] max-w-[calc(100%-24px)] rounded-3xl border border-white/15 bg-slate-950/80 p-4 shadow-2xl backdrop-blur lg:block">
                  {detailCard}
                </div>
              )}

              {/* Intro: chú thích + bỏ qua */}
              {inIntro && (
                <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-4">
                  <div className="flex items-center gap-1.5">
                    {INTRO_STEPS.map((_, i) => (
                      <span
                        key={i}
                        className={cn(
                          "h-1.5 rounded-full transition-all",
                          i === introStep ? "w-6 bg-amber-400" : "w-1.5 bg-white/30",
                        )}
                      />
                    ))}
                  </div>
                  <p
                    key={introStep}
                    className="max-w-md rounded-2xl border border-white/12 bg-slate-950/75 px-4 py-3 text-center text-sm leading-relaxed text-white/90 backdrop-blur"
                  >
                    {txt(INTRO_STEPS[introStep].caption)}
                  </p>
                  <button
                    type="button"
                    onClick={endIntro}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-slate-950/70 px-4 py-2 text-xs font-medium text-white backdrop-blur transition-colors hover:border-amber-200/70"
                  >
                    {txt(DNA_UI.skipIntro)}
                    <ArrowRight className="size-3.5" />
                  </button>
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Thẻ chi tiết dưới khung (mobile) — không bao giờ phủ mô hình */}
        {detailCard && !inIntro && (
          <div className="mt-4 rounded-3xl border bg-slate-950/90 p-4 text-white lg:hidden">
            {detailCard}
          </div>
        )}

        <div className="mt-4 lg:hidden">
          <DnaPanel type={type} focus={focus} onFocus={handleFocus} />
        </div>
        <div className="hidden w-[364px] shrink-0 lg:block lg:h-[640px]">
          <DnaPanel type={type} focus={focus} onFocus={handleFocus} />
        </div>
      </div>

      {/* Số liệu nhanh */}
      <section className="mt-8">
        <h2 className="font-display text-2xl font-bold tracking-tight">
          {txt(DNA_UI.quickFactsTitle)}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {QUICK_FACTS.map((f) => (
            <div key={f.value} className="rounded-3xl border bg-white/[0.03] p-4">
              <p className="font-display text-3xl font-bold text-amber-300">{f.value}</p>
              <p className="mt-1.5 text-sm font-medium">{txt(f.label)}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {txt(f.sub)}
              </p>
              <p className="mt-2 text-[10px] text-muted-foreground/80">
                {en ? "Source" : "Nguồn"}: {f.source}
              </p>
            </div>
          ))}
        </div>
      </section>

      {exploreNext("dna")}

      <DnaModelDetails type={type} />
        </>
      )}
    </div>
  );
}
