"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import {
  Activity,
  ArrowRightLeft,
  BatteryCharging,
  Bubbles,
  ChevronDown,
  Cloud,
  CloudFog,
  CloudRain,
  Droplets,
  FlaskConical,
  Flame,
  Fuel,
  Layers,
  LayoutGrid,
  Leaf,
  Loader2,
  Milk,
  Mountain,
  Pause,
  Play,
  RotateCcw,
  Scale,
  Sun,
  TestTube,
  Thermometer,
  Wind,
  Zap,
} from "lucide-react";

import { ELEMENT_BY_SYMBOL } from "@/lib/periodic-table/elements";
import {
  REACTIONS,
  REACTION_BY_ID,
  REACTION_GROUPS,
} from "@/lib/reaction-lab/reactions";
import type {
  Reaction,
  ReactionGroupKey,
  ReactionId,
  ReactionTypeKey,
} from "@/lib/reaction-lab/reactions";
import { LESSONS, REACTION_CONTENT } from "@/lib/reaction-lab/content";
import type {
  AtomElements,
  DepthLevel,
  LessonStepContent,
  LocalizedText,
} from "@/lib/reaction-lab/content";
import { useObjectListbox } from "@/components/tools/object-listbox";
import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";
import {
  ContextLostGuard,
  SceneLoadOverlay,
  STAGE_BAR_DARK,
  STAGE_DARK,
  StageFullscreenButton,
  WebGLGate,
} from "@/components/tools/shell-kit";
import { useStageFullscreen } from "@/components/immersive/immersive-chrome";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { StageSpec } from "./lab-scene";

/**
 * Chemical Reaction Lab — danh mục 21 phản ứng đã kiểm chứng, mỗi phản
 * ứng một bài học dẫn dắt 5 bước trên cùng sân khấu 3D. Chế độ Tự do và
 * Build the Molecule đã gỡ theo yêu cầu chủ sở hữu 2026-12-15; liên kết
 * cũ (kể cả tham số lạ trên URL) vẫn mở thẳng vào danh mục bài học.
 */

/** Màn hình chờ khi chunk cảnh 3D đang nạp: spinner + nhãn dịch sẵn
 * (`loadingScene`) thay cho dấu "…" trần của bản đầu (kiểm toán
 * 2026-12-09, H-8: mọi bề mặt mô hình phải nói rõ đang tải gì). */
function LabSceneFallback() {
  const t = useTranslations("reactionLab");
  return (
    <div role="status" className="grid h-full w-full place-items-center">
      <span className="flex items-center gap-3 text-sm text-white/70">
        <Loader2 className="size-4 animate-spin" />
        {t("loadingScene")}
      </span>
    </div>
  );
}

const LabScene = dynamic(
  () => import("./lab-scene").then((mod) => mod.LabScene),
  {
    ssr: false,
    loading: () => <LabSceneFallback />,
  },
);

const REACTION_ICONS: Record<ReactionId, typeof Droplets> = {
  water: Droplets,
  salt: LayoutGrid,
  "carbon-dioxide": Cloud,
  ammonia: Wind,
  rust: Layers,
  "methane-combustion": Flame,
  electrolysis: Zap,
  magnesium: Sun,
  "zinc-acid": TestTube,
  photosynthesis: Leaf,
  respiration: Activity,
  "limestone-acid": Mountain,
  "iron-copper-sulfate": ArrowRightLeft,
  precipitation: CloudRain,
  "peroxide-decomposition": Bubbles,
  neutralisation: Scale,
  quicklime: Thermometer,
  limewater: Milk,
  "ammonia-hydrochloric": CloudFog,
  "ethanol-combustion": Fuel,
  "zinc-copper-sulfate": BatteryCharging,
};

const GROUP_LABEL_KEYS: Record<ReactionGroupKey, string> = {
  bonding: "groupBonding",
  energy: "groupEnergy",
  "earth-life": "groupEarthLife",
  solution: "groupSolution",
};

const TYPE_LABEL_KEYS: Record<ReactionTypeKey, string> = {
  synthesis: "typeSynthesis",
  combustion: "typeCombustion",
  oxidation: "typeOxidation",
  decomposition: "typeDecomposition",
  displacement: "typeDisplacement",
  photosynthesis: "typePhotosynthesis",
  respiration: "typeRespiration",
  "acid-carbonate": "typeAcidCarbonate",
  "acid-base": "typeAcidBase",
  precipitation: "typePrecipitation",
};

/** Chú thích trung thực dưới sân khấu cho 12 phản ứng mở rộng; các cảnh
 * gốc có chú thích riêng trong lab-scene (mạng tinh thể, điện phân…). */
const CAPTION_KEYS: Partial<Record<ReactionId, string>> = {
  photosynthesis: "captionPhotosynthesis",
  respiration: "captionRespiration",
  "limestone-acid": "captionIonicSolution",
  "iron-copper-sulfate": "captionIonicSolution",
  "zinc-copper-sulfate": "captionIonicSolution",
  precipitation: "captionIonicSolution",
  neutralisation: "captionNeutralisation",
  limewater: "captionIonicSolution",
  "peroxide-decomposition": "captionPeroxide",
  quicklime: "captionQuicklime",
  "ammonia-hydrochloric": "captionAmmoniaHydrochloric",
  "ethanol-combustion": "captionEthanol",
};

/** Công thức hoá học với chỉ số dưới: "Fe(OH)3" → Fe(OH)₃. */
export function Formula({ formula }: { formula: string }) {
  const parts = formula.split(/(\d+)/);
  return (
    <>
      {parts.map((part, i) =>
        /^\d+$/.test(part) ? <sub key={i}>{part}</sub> : <span key={i}>{part}</span>,
      )}
    </>
  );
}

export function EquationLine({
  reaction,
  className,
}: {
  reaction: Reaction;
  className?: string;
}) {
  const side = (species: Reaction["reactants"]) =>
    species.map((s, i) => (
      <span key={i}>
        {i > 0 && <span className="mx-1.5 opacity-70">+</span>}
        {s.coefficient > 1 && <span>{s.coefficient}</span>}
        <Formula formula={s.formula} />
      </span>
    ));
  return (
    <span className={className}>
      {side(reaction.reactants)}
      <span className="mx-2 text-cyan-300">→</span>
      {side(reaction.products)}
    </span>
  );
}

export function ReactionLab() {
  const t = useTranslations("reactionLab");
  const locale = useLocale();
  const reducedMotion = usePrefersReducedMotion();
  const L = (text: LocalizedText) => (locale === "en" ? text.en : text.vi);

  const [lessonId, setLessonId] = useState<ReactionId>("water");
  const [lessonStep, setLessonStep] = useState(0);
  const [lessonRunId, setLessonRunId] = useState(0);
  const [depth, setDepth] = useState<DepthLevel>("simple");
  const [resetSignal, setResetSignal] = useState(0);
  // B8: deep-link ?reaction=&step= (step 1-based cho người chia sẻ) +
  // thông báo một dòng khi link Tự do/Build cũ được mở.
  const [legacyNotice, setLegacyNotice] = useState(false);
  const deepLinkReady = useRef(false);
  // B10: tạm dừng/tua vòng lặp bước 3 (chỉ cảnh morph của bài học).
  const [scenePaused, setScenePaused] = useState(false);
  const [scrubValue, setScrubValue] = useState(0);
  const scrubRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLElement>(null);
  // Dưới lg danh mục nằm trong bảng trượt từ đáy, mở bằng chip bài học.
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const legacyValues = ["free", "build", "build-molecule", "tu-do", "tudo"];
    const isLegacy = ["mode", "tab", "view"].some((key) =>
      legacyValues.includes((params.get(key) ?? "").toLowerCase()),
    ) || params.has("build") || params.has("free");
    if (isLegacy) setLegacyNotice(true);
    const reactionParam = params.get("reaction");
    if (reactionParam && REACTION_BY_ID.has(reactionParam as ReactionId)) {
      setLessonId(reactionParam as ReactionId);
    }
    const stepParam = Number(params.get("step"));
    if (Number.isInteger(stepParam) && stepParam >= 1 && stepParam <= 5) {
      setLessonStep(stepParam - 1);
    }
    deepLinkReady.current = true;
  }, []);

  useEffect(() => {
    if (!deepLinkReady.current) return;
    const url = new URL(window.location.href);
    url.searchParams.set("reaction", lessonId);
    url.searchParams.set("step", String(lessonStep + 1));
    for (const key of ["mode", "tab", "view", "build", "free"]) {
      url.searchParams.delete(key);
    }
    window.history.replaceState(null, "", url);
  }, [lessonId, lessonStep]);

  // Đổi bài/bước: hoạt cảnh chạy lại bình thường, bỏ tạm dừng/tua cũ.
  useEffect(() => {
    setScenePaused(false);
    scrubRef.current = null;
  }, [lessonId, lessonStep]);
  const { frameRef, isFullscreen, toggleFullscreen } =
    useStageFullscreen<HTMLElement>();

  // Vào bước có cảnh phản ứng của bài học (bước 3 và bước 5; hoặc bấm
  // chạy lại) thì cảnh chạy lại từ đầu. Bài nước ở bước 3 dùng cảnh
  // liên kết vòng lặp riêng nên runId chỉ thực sự tác động ở bước 5.
  useEffect(() => {
    if (lessonStep === 2 || lessonStep === 4) {
      setLessonRunId((r) => r + 1);
    }
  }, [lessonStep, lessonId]);

  const lesson = LESSONS[lessonId];
  const reaction = REACTION_BY_ID.get(lessonId) ?? REACTIONS[0];
  const captionKey = CAPTION_KEYS[lessonId];

  const stage: StageSpec = useMemo(() => {
    switch (lessonStep) {
      case 0:
        return {
          kind: "lesson-atoms",
          elements: lesson.atomElements,
          highlightValence: false,
        };
      case 1:
        return {
          kind: "lesson-atoms",
          elements: lesson.atomElements,
          highlightValence: true,
        };
      case 2:
        // Bài nước giữ cảnh liên kết vòng lặp riêng của nó; các bài
        // khác diễn cảnh morph của phản ứng, chạy vòng lặp.
        return lessonId === "water"
          ? { kind: "lesson-bonding" }
          : {
              kind: "lesson-reaction",
              reactionId: lessonId,
              runId: lessonRunId,
              loop: true,
            };
      case 3:
        return lessonId === "water"
          ? { kind: "lesson-molecule" }
          : { kind: "lesson-product", reactionId: lessonId };
      default:
        return lessonId === "water"
          ? { kind: "lesson-equation", runId: lessonRunId }
          : {
              kind: "lesson-reaction",
              reactionId: lessonId,
              runId: lessonRunId,
              loop: false,
            };
    }
  }, [lessonId, lesson, lessonStep, lessonRunId]);

  /** Bắt đầu bài học dẫn dắt của một phản ứng — luôn từ bước 1. */
  const startLesson = (id: ReactionId) => {
    setLessonId(id);
    setLessonStep(0);
    setLessonRunId((r) => r + 1);
    setSheetOpen(false);
    // B6: chọn xong trên mobile thì đưa sân khấu vào khung nhìn để thấy
    // cảnh đổi, thay vì đổi lặng lẽ ngoài màn hình.
    if (window.innerWidth < 1024) {
      stageRef.current?.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }
  };

  return (
    <div className={cn(STAGE_DARK, "overflow-hidden")}>
      {/* Thanh tiêu đề trong ứng dụng */}
      <div
        className={cn(
          "flex flex-wrap items-center gap-3 border-b px-4 py-3",
          STAGE_BAR_DARK,
        )}
      >
        <span className="grid size-8 flex-none place-items-center rounded-lg bg-gradient-to-br from-cyan-700 to-cyan-400 text-white">
          <FlaskConical className="size-4.5" />
        </span>
        <div className="text-[0.9375rem] font-bold leading-tight">
          Chemical Reaction Lab
          <small className="block text-meta font-medium text-stage-faint">
            {t("title")}
          </small>
        </div>
        <span className="flex-1" />
        <span className="hidden min-h-10 items-center rounded-full bg-cyan-400 px-3.5 text-panel font-semibold text-cyan-950 lg:inline-flex">
          {t("lessonChip")}: {L(REACTION_CONTENT[lessonId].name)}
        </span>
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger
            aria-label={`${t("lessonChip")}: ${L(REACTION_CONTENT[lessonId].name)} — ${t("changeReaction")}`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-cyan-400 px-3.5 text-panel font-semibold text-cyan-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:hidden"
          >
            {t("lessonChip")}: {L(REACTION_CONTENT[lessonId].name)}
            <ChevronDown aria-hidden="true" className="size-4 flex-none" />
          </SheetTrigger>
          <SheetContent
            side="bottom"
            aria-describedby={undefined}
            className="max-h-[80dvh] gap-0 rounded-t-3xl border-stage-border bg-stage-bar text-stage-fg"
          >
            <SheetTitle className="flex-none px-4 pt-4 pb-3 pr-14">
              {t("catalogueHeading")} · {REACTIONS.length}
            </SheetTitle>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
              <CatalogueGroups
                activeReactionId={lessonId}
                onStartLesson={startLesson}
              />
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {legacyNotice && (
        <p className="border-b border-amber-300/25 bg-amber-300/10 px-4 py-2 text-panel text-amber-100">
          {t("legacyLinkNotice")}
        </p>
      )}
      {/* B6/B9: thông báo trình đọc màn hình khi đổi bài/bước. */}
      <p aria-live="polite" className="sr-only">
        {L(REACTION_CONTENT[lessonId].name)} —{" "}
        {t("stepOf", { current: lessonStep + 1, total: lesson.steps.length })}:{" "}
        {L(lesson.steps[lessonStep].title)}
      </p>

      {/* Mobile (TOOL-16): sân khấu lên đầu, rồi phương trình, panel
          bài học, timeline; danh mục 21 mục nằm trong bảng trượt.
          Desktop giữ lưới 3 cột bằng col/row tường minh nên order không
          tác động. Hàng đầu KHOÁ theo chiều cao màn hình: để `1fr` thì
          cột dài nhất (danh mục) kéo sân khấu cao theo, thanh bước rơi
          khỏi màn hình. 19rem = header trang + thanh tiêu đề + phương
          trình + thanh bước. */}
      <div className="flex flex-col lg:grid lg:grid-cols-[248px_minmax(0,1fr)_336px] lg:grid-rows-[clamp(420px,calc(100dvh-19rem),760px)_auto_auto]">
        <Catalogue activeReactionId={lessonId} onStartLesson={startLesson} />

        {/* Sân khấu 3D */}
        <section ref={(el) => { frameRef.current = el; stageRef.current = el; }} className="relative order-1 scroll-mt-20 lg:col-start-2 lg:row-start-1">
          <div
            className={cn(
              "relative h-[340px] w-full sm:h-[400px] lg:h-full",
              isFullscreen && "h-full sm:h-full",
            )}
            style={{
              background:
                "radial-gradient(90% 90% at 55% 25%, #0A1B33 0%, var(--stage-ink-deep) 62%, #02040C 100%)",
            }}
          >
            <WebGLGate unsupportedLabel={t("webglUnsupported")}>
              <ContextLostGuard>
              <LabScene
                stage={stage}
                // Electron + nhãn nguyên tử luôn hiện (mặc định cũ);
                // nút bật/tắt đã gỡ theo yêu cầu chủ sở hữu 2026-12-11.
                showElectrons
                showLabels
                reducedMotion={reducedMotion}
                resetSignal={resetSignal}
                hbondLabel={t("hbondLabel")}
                latticeCaption={t("latticeCaption")}
                mgoLatticeCaption={t("mgoLatticeCaption")}
                electrolysisCaption={t("electrolysisCaption")}
                zincCaption={t("zincCaption")}
                rustCaption={t("rustCaption")}
                angleLabel={locale === "en" ? "104.5°" : "104,5°"}
                co2AngleLabel="180°"
                nh3AngleLabel="~107°"
                ch4AngleLabel={locale === "en" ? "109.5°" : "109,5°"}
                lonePairLabel={t("lonePairLabel")}
                reactionCaption={captionKey ? t(captionKey) : null}
                paused={scenePaused}
                scrubRef={scrubRef}
              />
              </ContextLostGuard>
              <SceneLoadOverlay label={t("loadingScene")} variant="pill" />
            </WebGLGate>

            {/* Điều khiển góc nhìn — chỉ còn Đặt lại góc; hai nút
                Electron/Nhãn đã gỡ 2026-12-11, cảnh giữ mặc định hiện. */}
            <div className="absolute right-3 top-3 z-10 flex gap-1.5">
              <Button
                type="button"
                variant="stage-ghost"
                size="sm"
                onClick={() => setResetSignal((s) => s + 1)}
                className="min-h-11 gap-1 rounded-lg border border-white/15 bg-stage-bar/85 px-2.5 text-label font-semibold text-stage-dim hover:bg-stage-bar/85 hover:text-white"
              >
                <RotateCcw className="size-3.5" />
                <span className="hidden sm:inline">{t("resetView")}</span>
              </Button>
              <StageFullscreenButton
                isFullscreen={isFullscreen}
                onToggle={toggleFullscreen}
              />
            </div>
          </div>
        </section>

        {/* B10: tạm dừng + tua vòng lặp bước 3 (không áp cho cảnh liên
            kết riêng của bài nước). */}
        {lessonStep === 2 && lessonId !== "water" && (
          <div className="relative z-10 order-1 flex items-center gap-3 border-t border-white/5 bg-[#090F20]/90 px-4 py-2 lg:col-start-2 lg:row-start-1 lg:self-end lg:border-t-0 lg:bg-transparent">
            <Button
              type="button"
              variant="stage-ghost"
              size="sm"
              aria-pressed={scenePaused}
              onClick={() => {
                if (scenePaused) scrubRef.current = null;
                setScenePaused((v) => !v);
              }}
              className="min-h-11 gap-1.5 rounded-lg border border-white/15 bg-stage-bar/85 px-3 text-label font-semibold text-stage-dim hover:text-white"
            >
              {scenePaused ? <Play className="size-4" /> : <Pause className="size-4" />}
              {scenePaused ? t("resumeScene") : t("pauseScene")}
            </Button>
            <input
              type="range"
              min={0}
              max={100}
              value={scrubValue}
              aria-label={t("scrubLabel")}
              onChange={(e) => {
                const v = Number(e.target.value);
                setScrubValue(v);
                scrubRef.current = v / 100;
                setScenePaused(true);
              }}
              className="min-h-11 flex-1 accent-cyan-300"
            />
          </div>
        )}

        {/* Thanh phương trình */}
        <div
          className={cn(
            "order-2 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-t px-4 py-3 lg:col-span-3 lg:row-start-2",
            STAGE_BAR_DARK,
          )}
        >
          <EquationLine
            reaction={reaction}
            className="text-[1.0625rem] font-bold tracking-wide"
          />
          <span className="rounded-full border border-emerald-300/30 bg-emerald-300/10 px-2.5 py-0.5 text-meta font-bold text-emerald-200">
            {t(TYPE_LABEL_KEYS[reaction.typeKey])}
          </span>
          {reaction.simplified && (
            <span className="rounded-full border border-amber-300/35 bg-amber-300/10 px-2.5 py-0.5 text-meta font-bold text-amber-200">
              {t("simplifiedBadge")} · Simplified
            </span>
          )}
          <span className="text-xs text-stage-faint">{t("balancedNote")}</span>
        </div>

        {/* Panel bài học */}
        <EducationPanel
          reaction={reaction}
          lessonSteps={lesson.steps}
          lessonAtomElements={lesson.atomElements}
          lessonStep={lessonStep}
          onStepChange={setLessonStep}
          depth={depth}
          onDepthChange={setDepth}
          onLessonReplay={() => setLessonRunId((r) => r + 1)}
        />

        {/* Timeline bài học */}
        <nav
          aria-label={t("lessonStepsHeading", {
            name: L(REACTION_CONTENT[lessonId].name),
          })}
          className="order-4 flex border-t border-white/5 bg-[#090F20]/90 px-2 py-2.5 lg:col-span-3 lg:row-start-3 lg:px-4"
        >
          {lesson.steps.map((step, i) => {
            const state =
              i < lessonStep ? "done" : i === lessonStep ? "on" : "todo";
            return (
              <button
                key={i}
                type="button"
                onClick={() => setLessonStep(i)}
                aria-current={state === "on" ? "step" : undefined}
                className="relative flex min-h-11 flex-1 flex-col items-center gap-1.5 px-1 text-center"
              >
                <span
                  className={cn(
                    "z-10 grid size-6 place-items-center rounded-full border-2 text-meta font-bold",
                    state === "done" &&
                      "border-cyan-300 bg-cyan-950 text-cyan-100",
                    state === "on" &&
                      "border-amber-300 bg-amber-300 text-amber-950 shadow-[0_0_0_5px_rgba(255,216,77,.18)]",
                    state === "todo" &&
                      "border-white/25 bg-stage-bar text-stage-faint",
                  )}
                >
                  {state === "done" ? "✓" : i + 1}
                </span>
                <span
                  className={cn(
                    "min-h-8 text-label font-semibold leading-tight",
                    state === "on" ? "text-amber-200" : "text-stage-faint",
                  )}
                >
                  {L(step.title)}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

interface CatalogueProps {
  activeReactionId: ReactionId;
  onStartLesson: (id: ReactionId) => void;
}

/** Cột danh mục trên desktop; dưới lg cùng nội dung nằm trong bảng trượt. */
function Catalogue(props: CatalogueProps) {
  const t = useTranslations("reactionLab");
  return (
    <aside
      className={cn(
        "hidden border-r lg:col-start-1 lg:row-start-1 lg:flex lg:min-h-0 lg:flex-col",
        STAGE_BAR_DARK,
        "bg-stage-bar/55",
      )}
    >
      <h3 className="flex-none px-3 pt-3 pb-2 text-label font-bold uppercase tracking-widest text-stage-faint">
        {t("catalogueHeading")} · {REACTIONS.length}
      </h3>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 lab-compact:pb-1">
        <CatalogueGroups {...props} />
      </div>
    </aside>
  );
}

/** Bốn nhóm gập, mỗi lúc mở một nhóm — nhóm chứa bài đang học tự mở. */
function CatalogueGroups({ activeReactionId, onStartLesson }: CatalogueProps) {
  const t = useTranslations("reactionLab");
  const activeGroup = REACTION_BY_ID.get(activeReactionId)?.group ?? null;
  const [openGroup, setOpenGroup] = useState<ReactionGroupKey | null>(
    activeGroup,
  );
  // Bài đổi từ bên ngoài (liên kết ?reaction=) thì mở đúng nhóm của nó.
  useEffect(() => setOpenGroup(activeGroup), [activeGroup]);

  return (
    <>
      {REACTION_GROUPS.map((group) => (
        <CatalogueGroup
          key={group}
          group={group}
          open={openGroup === group}
          onToggle={() => setOpenGroup((g) => (g === group ? null : group))}
          activeReactionId={activeReactionId}
          onStartLesson={onStartLesson}
        />
      ))}
      <p className="px-2.5 pt-3 text-meta text-stage-faint lab-compact:pt-1.5">
        <span aria-hidden="true" className="mr-1.5 font-bold text-amber-200">
          ≈
        </span>
        {t("simplifiedBadge")}
      </p>
    </>
  );
}

function CatalogueGroup({
  group,
  open,
  onToggle,
  activeReactionId,
  onStartLesson,
}: CatalogueProps & {
  group: ReactionGroupKey;
  open: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("reactionLab");
  const locale = useLocale();
  const listId = useId();
  const reactions = REACTIONS.filter((r) => r.group === group);
  const activeIndex = reactions.findIndex((r) => r.id === activeReactionId);

  // Chọn phản ứng bằng bàn phím (audit P2-6): mỗi nhóm là một listbox —
  // một điểm dừng Tab, mũi tên di chuyển, Enter bắt đầu bài học.
  const listbox = useObjectListbox({
    count: reactions.length,
    selectedIndex: activeIndex,
  });

  return (
    <div className="border-b border-white/5">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={onToggle}
        className={cn(
          "flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left text-panel lab-compact:min-h-8.5 font-semibold transition-colors hover:bg-white/5",
          activeIndex >= 0 ? "text-white" : "text-stage-dim",
        )}
      >
        <span className="flex-1">{t(GROUP_LABEL_KEYS[group])}</span>
        <span className="text-meta font-medium text-stage-faint">
          {reactions.length}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-4 flex-none text-stage-faint transition-transform motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      {/* Nhóm gập vẫn nằm trong HTML (chỉ ẩn) để máy tìm kiếm đọc đủ 21 tên. */}
      <div
        id={listId}
        {...listbox.containerProps}
        aria-label={`${t(GROUP_LABEL_KEYS[group])} — ${t("objectListLabel")}`}
        className={cn("flex-col gap-0.5 pb-2 lab-compact:gap-0 lab-compact:pb-1", open ? "flex" : "hidden")}
      >
        {reactions.map((reaction, index) => {
          const Icon = REACTION_ICONS[reaction.id];
          const active = index === activeIndex;
          const name =
            locale === "en"
              ? REACTION_CONTENT[reaction.id].name.en
              : REACTION_CONTENT[reaction.id].name.vi;
          return (
            <button
              key={reaction.id}
              type="button"
              {...listbox.getItemProps(index, active)}
              onClick={() => onStartLesson(reaction.id)}
              aria-label={`${name}${reaction.simplified ? ` · ${t("simplifiedBadge")}` : ""}`}
              title={t("startLesson")}
              className={cn(
                "flex min-h-11 flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border px-2.5 py-1.5 text-left text-panel transition-colors lab-compact:min-h-7.5 lab-compact:py-0.5",
                active
                  ? "border-cyan-300/40 bg-cyan-300/10 font-semibold text-white"
                  : "border-transparent text-stage-dim hover:bg-white/5 hover:text-white",
              )}
            >
              <Icon className="size-4 flex-none text-cyan-300" />
              <span className="min-w-0 flex-1">{name}</span>
              {reaction.simplified && (
                <span className="flex-none text-panel font-bold text-amber-200">
                  ≈
                </span>
              )}
              {active && (
                <EquationLine
                  reaction={reaction}
                  className="basis-full text-meta font-medium tracking-tight text-stage-soft lab-compact:hidden"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function EducationPanel({
  reaction,
  lessonSteps,
  lessonAtomElements,
  lessonStep,
  onStepChange,
  depth,
  onDepthChange,
  onLessonReplay,
}: {
  reaction: Reaction;
  lessonSteps: LessonStepContent[];
  lessonAtomElements: AtomElements;
  lessonStep: number;
  onStepChange: (step: number) => void;
  depth: DepthLevel;
  onDepthChange: (depth: DepthLevel) => void;
  onLessonReplay: () => void;
}) {
  const t = useTranslations("reactionLab");

  const depthControl = (
    <div
      className="inline-flex self-start rounded-full bg-black/30 p-1"
      role="group"
      aria-label={t("depthLabel")}
    >
      {(
        [
          { key: "simple", label: t("depthSimple") },
          { key: "intermediate", label: t("depthIntermediate") },
          { key: "advanced", label: t("depthAdvanced") },
        ] as const
      ).map((item) => (
        <Button
          key={item.key}
          type="button"
          variant="stage-ghost"
          size="sm"
          onClick={() => onDepthChange(item.key)}
          aria-pressed={depth === item.key}
          className={cn(
            "min-h-11 rounded-full px-3 text-xs font-medium",
            depth === item.key
              ? "bg-cyan-800 font-semibold text-white shadow hover:bg-cyan-800"
              : "text-stage-faint hover:bg-transparent hover:text-stage-soft",
          )}
        >
          {item.label}
        </Button>
      ))}
    </div>
  );

  return (
    <aside
      className={cn(
        "order-3 flex flex-col border-t p-4 lg:col-start-3 lg:row-start-1 lg:min-h-0 lg:border-l lg:border-t-0",
        STAGE_BAR_DARK,
        "bg-stage-bar/92",
      )}
    >
      {depthControl}
      <LessonPanelBody
        reaction={reaction}
        steps={lessonSteps}
        atomElements={lessonAtomElements}
        step={lessonStep}
        depth={depth}
        onStepChange={onStepChange}
        onLessonReplay={onLessonReplay}
      />
    </aside>
  );
}

function LessonPanelBody({
  reaction,
  steps,
  atomElements,
  step,
  depth,
  onStepChange,
  onLessonReplay,
}: {
  reaction: Reaction;
  steps: LessonStepContent[];
  atomElements: AtomElements;
  step: number;
  depth: DepthLevel;
  onStepChange: (step: number) => void;
  onLessonReplay: () => void;
}) {
  const t = useTranslations("reactionLab");
  const locale = useLocale();
  const L = (text: LocalizedText) => (locale === "en" ? text.en : text.vi);
  const content = steps[step];
  const isLast = step === steps.length - 1;
  const reactionContent = REACTION_CONTENT[reaction.id];

  return (
    <div className="flex flex-1 flex-col lg:min-h-0">
      {/* Chỉ phần chữ cuộn; nút Tiếp/Quay lại luôn đứng yên dưới đáy cột.
          `key` theo bài/bước để bước mới luôn đọc từ dòng đầu. */}
      <div
        key={`${reaction.id}-${step}`}
        tabIndex={0}
        role="region"
        aria-label={L(content.title)}
        className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1"
      >
        <p className="mt-3 text-label font-bold uppercase tracking-widest text-cyan-300">
          {t("stepOf", { current: step + 1, total: steps.length })}
        </p>
        <h2 className="font-display mt-1.5 text-[1.3125rem] font-bold leading-snug">
          {L(content.title)}
        </h2>
        {step === 0 && (
          <p className="mt-1 text-xs text-stage-faint">{L(reactionContent.tagline)}</p>
        )}
        <p className="mt-2.5 text-panel leading-relaxed text-stage-soft">
          {L(content.body)}
        </p>
        {step === 1 && (
          <div className="mt-3 space-y-1.5">
            {atomElements.map((symbol) => {
              if (!symbol) return null;
              const element = ELEMENT_BY_SYMBOL.get(symbol)!;
              const valence = element.shells[element.shells.length - 1];
              return (
                <p
                  key={symbol}
                  className="rounded-lg border-l-[3px] border-amber-300 bg-amber-300/[.07] px-3 py-2 text-panel text-amber-100"
                >
                  {t("valenceLine", {
                    symbol,
                    valence,
                    en:
                      element.electronegativity == null
                        ? "—"
                        : locale === "en"
                          ? String(element.electronegativity)
                          : String(element.electronegativity).replace(".", ","),
                  })}
                </p>
              );
            })}
          </div>
        )}
        {depth !== "simple" && (
          <div className="mt-3 rounded-r-xl border-l-[3px] border-cyan-300 bg-cyan-300/[.07] px-3 py-2.5 text-panel leading-relaxed text-cyan-50">
            {L(content.detail)}
          </div>
        )}
        {isLast && (
          <>
            <h3 className="mt-4 text-panel font-bold text-stage-fg">
              {t("whyHeading")}
            </h3>
            <p className="mt-1.5 text-panel leading-relaxed text-stage-soft">
              {L(reactionContent.why[depth])}
            </p>
            <div className="mt-3 rounded-r-xl border-l-[3px] border-cyan-300 bg-cyan-300/[.07] px-3 py-2.5 text-panel leading-relaxed text-cyan-50">
              <strong className="mb-0.5 block text-cyan-100">
                {t("factHeading")}
              </strong>
              {L(reactionContent.fact)}
            </div>
          </>
        )}
      </div>
      <div className="mt-auto flex flex-none gap-2 pt-4">
        <Button
          type="button"
          variant="stage-ghost"
          disabled={step === 0}
          onClick={() => onStepChange(step - 1)}
          className="min-h-11 flex-1 rounded-xl border border-white/15 px-3 text-panel font-semibold whitespace-normal text-stage-soft hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-35"
        >
          ← {t("prevStep")}
        </Button>
        {isLast ? (
          <Button
            type="button"
            variant="stage"
            onClick={onLessonReplay}
            className="min-h-11 flex-1 gap-1.5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-3 text-panel font-bold whitespace-normal text-amber-950 hover:bg-transparent"
          >
            <Play className="size-4" />
            {t("replay")}
          </Button>
        ) : (
          <Button
            type="button"
            variant="stage"
            onClick={() => onStepChange(step + 1)}
            className="min-h-11 flex-[1.5] rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-2 text-panel font-bold text-amber-950 hover:bg-transparent"
          >
            {t("nextStep")} · {L(steps[step + 1].title)} →
          </Button>
        )}
      </div>
    </div>
  );
}
