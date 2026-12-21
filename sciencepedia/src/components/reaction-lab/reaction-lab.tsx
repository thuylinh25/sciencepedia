"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import {
  Activity,
  ArrowRightLeft,
  BatteryCharging,
  Bubbles,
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
  DepthLevel,
  LessonStepContent,
  LocalizedText,
} from "@/lib/reaction-lab/content";
import { useObjectListbox } from "@/components/tools/object-listbox";
import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";
import {
  ContextLostGuard,
  GestureHint,
  SceneLoadOverlay,
  STAGE_BAR_DARK,
  STAGE_DARK,
  StageFullscreenButton,
  WebGLGate,
} from "@/components/tools/shell-kit";
import { useStageFullscreen } from "@/components/immersive/immersive-chrome";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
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
    // B6: danh mục nằm đáy trang trên mobile — chạm là cuộn về sân khấu
    // để thấy cảnh đổi, thay vì đổi lặng lẽ ngoài màn hình.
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
        <span className="inline-flex min-h-10 items-center rounded-full bg-cyan-400 px-3.5 text-panel font-semibold text-cyan-950">
          {t("lessonChip")}: {L(REACTION_CONTENT[lessonId].name)}
        </span>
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
          bài học, timeline, danh mục cuối — ấn tượng đầu là mô hình,
          không phải danh mục 21 mục. Desktop giữ lưới 3 cột bằng
          col/row tường minh nên order không tác động. */}
      <div className="flex flex-col lg:grid lg:grid-cols-[248px_minmax(0,1fr)_336px] lg:grid-rows-[minmax(0,1fr)_auto_auto]">
        {/* Danh mục phản ứng — 21 mục chia 4 nhóm, cuộn trong cột */}
        <Catalogue activeReactionId={lessonId} onStartLesson={startLesson} />

        {/* Sân khấu 3D */}
        <section ref={(el) => { frameRef.current = el; stageRef.current = el; }} className="relative order-1 scroll-mt-20 lg:col-start-2 lg:row-start-1">
          <div
            className={cn(
              "relative h-[340px] w-full sm:h-[400px] lg:h-full lg:min-h-[560px]",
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
              <GestureHint
                storageKey="reaction-lab"
                variant="rotate"
                className="bottom-3"
              />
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

function Catalogue({
  activeReactionId,
  onStartLesson,
}: {
  activeReactionId: ReactionId;
  onStartLesson: (id: ReactionId) => void;
}) {
  const t = useTranslations("reactionLab");
  const locale = useLocale();

  // Chọn phản ứng bằng bàn phím (audit P2-6): danh mục là listbox —
  // một điểm dừng Tab, mũi tên di chuyển, Enter bắt đầu bài học.
  const reactionListbox = useObjectListbox({
    count: REACTIONS.length,
    selectedIndex: REACTIONS.findIndex(
      (reaction) => reaction.id === activeReactionId,
    ),
  });

  const listRef = useRef<HTMLDivElement>(null);
  let flatIndex = -1;
  return (
    <aside
      className={cn(
        "order-5 border-t lg:col-start-1 lg:border-t-0 lg:row-start-1 lg:min-h-0 lg:border-b-0 lg:border-r",
        STAGE_BAR_DARK,
        "bg-stage-bar/55",
      )}
    >
      <div className="px-3 py-3 lg:flex lg:max-h-full lg:flex-col">
        <h3 className="mb-2 text-label font-bold uppercase tracking-widest text-stage-faint">
          {t("catalogueHeading")} · {REACTIONS.length}
        </h3>
        {/* B6: nhảy nhóm trên mobile — dải cuộn ngang ~3,5k px cần lối
            tắt tới từng nhóm, không chỉ affordance cuộn. */}
        <div
          role="group"
          aria-label={t("groupJumpLabel")}
          className="mb-2 flex gap-1.5 overflow-x-auto pb-1 lg:hidden"
        >
          {REACTION_GROUPS.map((group) => (
            <button
              key={group}
              type="button"
              onClick={() => {
                const list = listRef.current;
                const target = list?.querySelector<HTMLElement>(
                  `[data-reaction-group="${group}"]`,
                );
                if (list && target) {
                  list.scrollTo({
                    left: target.offsetLeft - list.offsetLeft,
                    behavior: "smooth",
                  });
                }
              }}
              className="min-h-11 flex-none rounded-full border border-white/15 px-3 text-label font-semibold text-stage-dim"
            >
              {t(GROUP_LABEL_KEYS[group])}
            </button>
          ))}
        </div>
        <div
          ref={listRef}
          {...reactionListbox.containerProps}
          aria-label={t("objectListLabel")}
          className="flex gap-1.5 overflow-x-auto pb-1 lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-0.5 lg:overflow-x-visible lg:overflow-y-auto lg:pb-0 lg:pr-1"
        >
          {REACTION_GROUPS.map((group) => (
            <div
              key={group}
              role="group"
              aria-label={t(GROUP_LABEL_KEYS[group])}
              className="contents"
            >
              <span
                aria-hidden="true"
                data-reaction-group={group}
                className="flex flex-none items-center px-2.5 text-label font-bold uppercase tracking-widest text-stage-ghost lg:pb-1 lg:pt-2.5"
              >
                {t(GROUP_LABEL_KEYS[group])}
              </span>
              {REACTIONS.filter((r) => r.group === group).map((reaction) => {
                flatIndex += 1;
                const index = flatIndex;
                const Icon = REACTION_ICONS[reaction.id];
                const active = activeReactionId === reaction.id;
                return (
                  <button
                    key={reaction.id}
                    type="button"
                    {...reactionListbox.getItemProps(index, active)}
                    onClick={() => onStartLesson(reaction.id)}
                    aria-label={`${locale === "en" ? REACTION_CONTENT[reaction.id].name.en : REACTION_CONTENT[reaction.id].name.vi}${reaction.simplified ? ` · ${t("simplifiedBadge")}` : ""}`}
                    title={t("startLesson")}
                    className={cn(
                      "flex min-h-11 flex-none flex-wrap items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-panel text-stage-dim transition-colors lg:min-h-11 lg:flex-none",
                      active
                        ? "border border-cyan-300/40 bg-cyan-300/10 font-semibold text-white"
                        : "border border-transparent hover:bg-white/5 hover:text-white",
                    )}
                  >
                    <Icon className="size-4 flex-none text-cyan-300" />
                    <span className="whitespace-nowrap">
                      {locale === "en"
                        ? REACTION_CONTENT[reaction.id].name.en
                        : REACTION_CONTENT[reaction.id].name.vi}
                    </span>
                    <span className="ml-auto hidden text-meta text-stage-faint xl:inline">
                      <EquationLine reaction={reaction} />
                    </span>
                    {reaction.simplified && (
                      <span className="rounded-full border border-amber-300/35 bg-amber-300/10 px-1.5 py-px text-meta font-bold text-amber-200">
                        {t("simplifiedBadge")}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </aside>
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
  lessonAtomElements: [string, string];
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
        "order-3 flex flex-col border-t p-4 lg:col-start-3 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto lg:border-l lg:border-t-0",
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
      <p className="mt-auto hidden pt-4 text-meta leading-relaxed text-stage-faint lg:block">
        {t("balancedNote")}
      </p>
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
  atomElements: [string, string];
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
    <div className="flex flex-1 flex-col">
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
      <div className="mt-auto flex gap-2 pt-4">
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
