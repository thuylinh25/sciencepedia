"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowRight,
  Eye,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";

import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { assetUrl } from "@/lib/asset";
import { useAutoRotate } from "@/lib/hooks/use-auto-rotate";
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
import {
  ModelLoaderOverlay,
  ModelStageFrame,
} from "@/components/model-viewer/model-viewer-shell";
import { PillButton } from "@/components/immersive/immersive-chrome";
import {
  ContextLostGuard,
  useWebGLSupport,
} from "@/components/tools/shell-kit";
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

  /* Cổng WebGL lấy từ shell kit (trước đây trang tự chép hàm kiểm tra
   * riêng — audit P1-6 gom về một chỗ như các sân khấu khác). */
  const webgl = useWebGLSupport();
  const [started, setStarted] = useState(false);
  const [explored, setExplored] = useState<ReadonlySet<string>>(new Set());
  const [focus, setFocus] = useState<DnaFocus | null>(null);
  const [activeHotspot, setActiveHotspot] = useState<Hotspot | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [showBases, setShowBases] = useState(true);
  const [showBackbone, setShowBackbone] = useState(true);
  const [showHbonds, setShowHbonds] = useState(true);
  // Mobile: chú thích màu + công tắc hiển thị thu vào một nút
  // "Hiển thị" (Linh 21/12/2026: text che hết model trên mobile) —
  // mặc định đóng để sân khấu thuộc về mô hình; desktop giữ nguyên.
  const [displayOpen, setDisplayOpen] = useState(false);
  // Mặc định tự xoay; giảm chuyển động/Save-Data mặc định tắt, bấm tay
  // ghi đè được, 55s tự dừng (DELTA-C1/C4 — useAutoRotate).
  const { spinning: autoRotate, toggle: toggleAutoRotate } = useAutoRotate();
  const [homeSignal, setHomeSignal] = useState(0);
  const [exploreSignal, setExploreSignal] = useState(0);

  // Intro điện ảnh KHÔNG tự chạy khi mở trang (Linh, 21/12/2026): bấm
  // link thẳng tới /micro-world/dna — nhất là từ reel Facebook, nơi
  // localStorage luôn "lần đầu" — phải thấy ngay mô hình DNA, không
  // phải tế bào/nhân của intro. Intro chỉ chạy khi bấm nút xem lại.
  const [introPhase, setIntroPhase] = useState<"playing" | "off">("off");
  const [introStep, setIntroStep] = useState(0);
  const introTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const endIntro = useCallback(() => {
    if (introTimer.current) clearTimeout(introTimer.current);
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
                className="grid size-11 place-items-center rounded-xl text-xl font-bold text-stage-bg"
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
              className="-m-2 grid size-11 shrink-0 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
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
              <span className="mr-2 inline-grid size-6 place-items-center rounded-full bg-amber-400 text-xs font-bold text-stage-bg align-middle">
                {idx + 1}
              </span>
              {txt(h.title)}
            </h3>
            <button
              type="button"
              onClick={clearSelection}
              aria-label={t("closeDetail")}
              className="-m-2 grid size-11 shrink-0 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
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
        "flex min-h-11 items-center gap-1 rounded-full border px-2 py-1 text-meta font-medium backdrop-blur-glass transition-all lg:min-h-8",
        on
          ? "border-white/50 bg-white/15 text-white"
          : "border-white/15 bg-stage-bg/60 text-white/70",
      )}
    >
      {color && (
        <span
          className="size-2 rounded-full"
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
          href="/micro-world/animal-cell"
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
          href="/micro-world/animal-cell"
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

  // Biến thể DNA của sân khấu tràn viền (32 trang mô hình, Linh duyệt
  // 2026-12-14): cùng khung ModelStageFrame với các mô hình còn lại,
  // nhưng giữ nguyên hotspot/chú thích/công tắc/panel 4 tab/intro —
  // chuyển chế độ + gợi ý bắt đầu nằm dưới chip tiêu đề, nút Bắt đầu
  // khám phá + phát lại intro + tự xoay + đặt lại nằm trong pill kính,
  // panel 4 tab thành cột phải/sheet như các mô hình khác, thẻ chi
  // tiết nổi góc dưới-trái (desktop) hoặc đầu sheet (mobile).
  const peek = selectedBase
    ? {
        title: `${txt(DNA_UI.baseCardTitle)} ${txt(BASE_INFO[baseAt(selectedBase.strand, selectedBase.position)].name)}`,
        summary: txt(BASE_INFO[baseAt(selectedBase.strand, selectedBase.position)].note),
      }
    : activeHotspot
      ? { title: txt(activeHotspot.title), summary: txt(activeHotspot.body) }
      : { title: txt(type.name), summary: txt(type.tagline) };

  if (mode === "gene") {
    return (
      <div className="container-page py-8">
        <DnaModeSwitch active={mode} onSelect={selectMode} />
        <GeneExperience />
        {exploreNext("gene")}
      </div>
    );
  }

  return (
    <>
      <ModelStageFrame
        title={txt(type.name)}
        scaleLabel="~2 nm"
        backHref="/micro-world"
        backLabel={t("backToHub")}
        panelHidden={inIntro}
        mobileCanvasTopClass="top-[108px]"
        peek={peek}
        footerNote={
          <>
            {t("creditBy")}{" "}
            <a
              href={type.credit.url}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              “{type.credit.title}” — {type.credit.author}
            </a>{" "}
            ({type.credit.license}, RCSB PDB).
          </>
        }
        titleExtra={
          <div className="mt-1 w-[min(26rem,calc(100vw-24px))] lg:mt-2">
            <div className="[&_nav]:mb-0">
              <DnaModeSwitch active={mode} onSelect={selectMode} />
            </div>
            {!started && !inIntro && (
              <p className="mt-2 hidden max-w-md rounded-2xl border border-white/10 bg-stage-panel/55 px-3.5 py-2 text-xs leading-relaxed text-white/80 backdrop-blur-glass-md sm:block">
                {txt(DNA_UI.startHint)}
              </p>
            )}
          </div>
        }
        controls={
          <>
            {!started ? (
              <button
                type="button"
                onClick={startExploring}
                className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 to-rose-400 px-3 text-[11px] leading-[14px] font-bold whitespace-nowrap text-stage-bg transition-transform hover:scale-[1.03] sm:px-3.5 sm:text-xs"
              >
                <Sparkles className="size-4" aria-hidden />
                <span className="sm:hidden">{en ? "Explore" : "Khám phá"}</span><span className="hidden sm:inline">{txt(DNA_UI.startExploring)}</span>
              </button>
            ) : (
              <>
                <span className="hidden shrink-0 items-center rounded-full border border-amber-300/40 bg-amber-400/10 px-2.5 py-1 text-meta font-medium whitespace-nowrap text-amber-200 md:inline-flex">
                  {txt(DNA_UI.exploredCount)} {explored.size}/4{" "}
                  {txt(DNA_UI.explorePoints)}
                </span>
                <PillButton
                  onClick={exitExploring}
                  aria-label={txt(DNA_UI.exitExplore)}
                  title={txt(DNA_UI.exitExplore)}
                >
                  <X className="size-4 shrink-0" aria-hidden />
                </PillButton>
              </>
            )}
            {/* Phát lại intro ẩn trên mobile để pill không tràn khi
                nút Bắt đầu + nhãn Tự xoay đều có chữ (C6). */}
            <PillButton
              className="hidden sm:inline-flex"
              onClick={replayIntro}
              aria-label={txt(DNA_UI.replayIntro)}
              title={txt(DNA_UI.replayIntro)}
            >
              <Play className="size-4 shrink-0" aria-hidden />
            </PillButton>
            <PillButton
              onClick={toggleAutoRotate}
              pressed={autoRotate}
              aria-label={t("autoRotate")}
              title={t("autoRotate")}
            >
              {autoRotate ? (
                <Pause className="size-4 shrink-0" aria-hidden />
              ) : (
                <Play className="size-4 shrink-0" aria-hidden />
              )}
              <span className="hidden sm:inline">{t("autoRotate")}</span>
            </PillButton>
            <PillButton
              onClick={resetView}
              aria-label={t("resetView")}
              title={t("resetView")}
            >
              <RotateCcw className="size-4 shrink-0" aria-hidden />
              <span className="hidden xl:inline">{t("resetView")}</span>
            </PillButton>
            {/* Hiển thị nằm trong pill một hàng (mobile) thay nút nổi
                riêng che mô hình — Linh 20:51 22/12/2026. */}
            <PillButton
              className="lg:hidden"
              onClick={() => setDisplayOpen((v) => !v)}
              pressed={displayOpen}
              aria-expanded={displayOpen}
              aria-label={txt(DNA_UI.toggles)}
              title={txt(DNA_UI.toggles)}
            >
              <Eye className="size-4 shrink-0" aria-hidden />
              <span className="hidden sm:inline">{txt(DNA_UI.toggles)}</span>
            </PillButton>
          </>
        }
        panel={
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            {detailCard && !inIntro && (
              <div className="shrink-0 rounded-2xl border border-white/15 bg-stage-bg/90 p-4 text-white lg:hidden">
                {detailCard}
              </div>
            )}
            <div className="flex min-h-0 flex-1 flex-col [&>*]:min-h-0 [&>*]:flex-1">
              <DnaPanel type={type} focus={focus} onFocus={handleFocus} />
            </div>
          </div>
        }
      >
        <div className="relative h-full w-full">
          {webgl === false ? (
            <div className="grid h-full place-items-center px-6 text-center text-sm text-white/70">
              {t("webglUnsupported")}
            </div>
          ) : webgl ? (
            <>
              <ContextLostGuard>
              <DnaScene
                mode={inIntro ? "intro" : "main"}
                introStep={introStep}
                dnaUrl={assetUrl(type.model)}
                focus={focus}
                focusKey={focusKey}
                showBases={showBases}
                showBackbone={showBackbone}
                showHbonds={showHbonds}
                autoRotate={autoRotate}
                homeSignal={homeSignal}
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
              </ContextLostGuard>
              <ModelLoaderOverlay label={t("loadingModel")} />
              {/* Chú thích màu thường trực — gọn một hàng, nằm dưới
                  gợi ý điểm khám phá (titleExtra) nên không chồng nhau. */}
              {!inIntro && (
                <div data-chrome className={cn(
                    "absolute left-4 z-40 hidden w-fit max-w-[calc(100%-24px)] rounded-xl border border-white/12 bg-stage-bg/70 px-2 py-1 backdrop-blur-glass lg:block",
                    started ? "lg:top-[9rem]" : "lg:top-[12.25rem]",
                  )}>
                  <div className="flex flex-wrap items-center gap-x-1 gap-y-0">
                    <span className="pr-1 text-meta font-semibold tracking-wider text-white/80 uppercase">
                      {txt(DNA_UI.legendShort)}
                    </span>
                    {(Object.keys(BASE_COLORS) as BaseLetter[]).map((letter) => (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => handleFocus({ kind: "type", letter })}
                        className="flex min-h-11 min-w-11 items-center justify-center transition-transform hover:scale-105 lg:min-h-8 lg:min-w-9"
                        aria-label={`Base ${letter}`}
                      >
                        <span className="flex h-6 items-center gap-1 rounded-full bg-white/5 px-1.5 text-meta font-bold text-white/90">
                          <span
                            className="size-2 rounded-full"
                            style={{ backgroundColor: BASE_COLORS[letter] }}
                          />
                          {letter}
                        </span>
                      </button>
                    ))}
                    <span className="flex items-center gap-1 px-1 text-meta text-white/70">
                      <span className="size-2 rounded-full" style={{ backgroundColor: BACKBONE_COLOR }} />
                      {txt(DNA_UI.toggleBackbone)}
                    </span>
                    <span className="flex items-center gap-1 px-1 text-meta text-white/70">
                      <span className="size-2 rounded-full" style={{ backgroundColor: HBOND_COLOR }} />
                      H
                    </span>
                  </div>
                </div>
              )}

              {/* Mobile: một nút Hiển thị duy nhất; mở ra mới thấy chú
                  thích màu + công tắc — mặc định sân khấu chỉ có mô hình. */}
              {!inIntro && (
                <div data-chrome className="absolute bottom-2 left-2 z-40 lg:hidden">
                  {displayOpen && (
                    <div className="mb-1.5 w-[min(20rem,calc(100vw-24px))] rounded-2xl border border-white/15 bg-stage-bg/90 p-2.5 backdrop-blur-glass">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(Object.keys(BASE_COLORS) as BaseLetter[]).map((letter) => (
                          <button
                            key={letter}
                            type="button"
                            onClick={() => handleFocus({ kind: "type", letter })}
                            className="flex min-h-11 min-w-11 items-center justify-center"
                            aria-label={`Base ${letter}`}
                          >
                            <span className="flex h-6 items-center gap-1 rounded-full bg-white/5 px-1.5 text-meta font-bold text-white/90">
                              <span className="size-2 rounded-full" style={{ backgroundColor: BASE_COLORS[letter] }} />
                              {letter}
                            </span>
                          </button>
                        ))}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {toggleChip(txt(DNA_UI.toggleLabels), showLabels, setShowLabels)}
                        {toggleChip(txt(DNA_UI.toggleBases), showBases, setShowBases)}
                        {toggleChip(txt(DNA_UI.toggleBackbone), showBackbone, setShowBackbone, BACKBONE_COLOR)}
                        {toggleChip(txt(DNA_UI.toggleHbonds), showHbonds, setShowHbonds, HBOND_COLOR)}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Công tắc hiển thị (desktop) */}
              {!inIntro && (
                <div data-chrome className="absolute bottom-3 left-3 z-40 hidden max-w-[42%] flex-wrap gap-1.5 lg:flex">
                  {toggleChip(txt(DNA_UI.toggleLabels), showLabels, setShowLabels)}
                  {toggleChip(txt(DNA_UI.toggleBases), showBases, setShowBases)}
                  {toggleChip(txt(DNA_UI.toggleBackbone), showBackbone, setShowBackbone, BACKBONE_COLOR)}
                  {toggleChip(txt(DNA_UI.toggleHbonds), showHbonds, setShowHbonds, HBOND_COLOR)}
                </div>
              )}

              {/* Thẻ chi tiết nổi trong khung (desktop) */}
              {!inIntro && detailCard && (
                <div data-chrome className="absolute bottom-16 left-3 z-40 hidden w-[340px] max-w-[calc(100%-24px)] rounded-3xl border border-white/15 bg-stage-bg/80 p-4 shadow-overlay backdrop-blur-glass lg:block">
                  {detailCard}
                </div>
              )}

              {/* Intro: chú thích + bỏ qua */}
              {inIntro && (
                <div className="absolute inset-x-0 bottom-16 flex flex-col items-center gap-3 p-4 lg:bottom-20">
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
                    className="max-w-md rounded-2xl border border-white/12 bg-stage-bg/75 px-4 py-3 text-center text-sm leading-relaxed text-white/90 backdrop-blur-glass"
                  >
                    {txt(INTRO_STEPS[introStep].caption)}
                  </p>
                  <button
                    type="button"
                    onClick={endIntro}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-stage-bg/70 px-4 py-2 text-xs font-medium text-white backdrop-blur-glass transition-colors hover:border-amber-200/70"
                  >
                    {txt(DNA_UI.skipIntro)}
                    <ArrowRight className="size-3.5" />
                  </button>
                </div>
              )}
            </>
          ) : null}
        </div>
      </ModelStageFrame>

      <div className="container-page py-8">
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
              <p className="mt-2 text-meta text-muted-foreground">
                {en ? "Source" : "Nguồn"}: {f.source}
              </p>
            </div>
          ))}
        </div>
      </section>

      {exploreNext("dna")}

        <DnaModelDetails type={type} />
      </div>
    </>
  );
}
