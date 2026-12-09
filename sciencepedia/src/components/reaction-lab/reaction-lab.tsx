"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import {
  Cloud,
  Droplets,
  FlaskConical,
  Layers,
  LayoutGrid,
  Loader2,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Wind,
} from "lucide-react";

import {
  ELEMENTS,
  ELEMENT_BY_SYMBOL,
  elementName,
  foldText,
} from "@/lib/periodic-table/elements";
import type { ChemElement } from "@/lib/periodic-table/elements";
import {
  REACTIONS,
  SANDBOX_ELEMENTS,
  atomTotals,
  matchReaction,
} from "@/lib/reaction-lab/reactions";
import type { Reaction, ReactionId } from "@/lib/reaction-lab/reactions";
import {
  REACTION_CONTENT,
  WATER_LESSON_STEPS,
} from "@/lib/reaction-lab/content";
import type { DepthLevel, LocalizedText } from "@/lib/reaction-lab/content";
import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";
import {
  SceneLoadOverlay,
  STAGE_BAR_DARK,
  STAGE_DARK,
  WebGLGate,
} from "@/components/tools/shell-kit";
import { cn } from "@/lib/utils";
import { ELEMENT_COLORS } from "./lab-scene";
import type { StageSpec } from "./lab-scene";

/** Màn hình chờ khi chunk cảnh 3D đang nạp: spinner + nhãn dịch sẵn
 * (`loadingScene`) thay cho dấu "…" trần của bản đầu (kiểm toán
 * 2026-12-09, H-8: mọi bề mặt mô hình phải nói rõ đang tải gì). */
function LabSceneFallback() {
  const t = useTranslations("reactionLab");
  return (
    <div className="grid h-full w-full place-items-center">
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

const SANDBOX_SET = new Set<string>(SANDBOX_ELEMENTS);
const MAX_PER_ELEMENT = 12;
const REACTION_ICONS: Record<ReactionId, typeof Droplets> = {
  water: Droplets,
  salt: LayoutGrid,
  "carbon-dioxide": Cloud,
  ammonia: Wind,
  rust: Layers,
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

  const [mode, setMode] = useState<"lesson" | "sandbox">("lesson");
  const [lessonStep, setLessonStep] = useState(0);
  const [lessonRunId, setLessonRunId] = useState(0);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [depth, setDepth] = useState<DepthLevel>("simple");
  const [showElectrons, setShowElectrons] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);
  const [runId, setRunId] = useState(0);
  const [search, setSearch] = useState("");

  const match = useMemo(() => matchReaction(counts), [counts]);
  const matchedId = match.type === "match" ? match.reaction.id : null;
  const prevMatched = useRef<string | null>(null);
  useEffect(() => {
    if (matchedId && matchedId !== prevMatched.current) {
      setRunId((r) => r + 1);
    }
    prevMatched.current = matchedId;
  }, [matchedId]);

  // Vào bước 5 của bài nước (hoặc bấm chạy lại) thì cảnh phương trình chạy lại.
  useEffect(() => {
    if (mode === "lesson" && lessonStep === 4) setLessonRunId((r) => r + 1);
  }, [mode, lessonStep]);

  const stage: StageSpec = useMemo(() => {
    if (mode === "lesson") {
      switch (lessonStep) {
        case 0:
          return { kind: "lesson-atoms", highlightValence: false };
        case 1:
          return { kind: "lesson-atoms", highlightValence: true };
        case 2:
          return { kind: "lesson-bonding" };
        case 3:
          return { kind: "lesson-molecule" };
        default:
          return { kind: "lesson-equation", runId: lessonRunId };
      }
    }
    if (match.type === "match") {
      return { kind: "reaction", reactionId: match.reaction.id, runId };
    }
    return { kind: "idle", counts };
  }, [mode, lessonStep, lessonRunId, match, runId, counts]);

  const totalAtoms = Object.values(counts).reduce((a, b) => a + b, 0);

  const addElement = (symbol: string) => {
    setCounts((prev) => {
      const current = prev[symbol] ?? 0;
      if (current >= MAX_PER_ELEMENT) return prev;
      if (Object.values(prev).reduce((a, b) => a + b, 0) >= 30) return prev;
      return { ...prev, [symbol]: current + 1 };
    });
  };

  const removeElement = (symbol: string) => {
    setCounts((prev) => {
      const current = prev[symbol] ?? 0;
      if (current <= 0) return prev;
      const next = { ...prev };
      if (current === 1) delete next[symbol];
      else next[symbol] = current - 1;
      return next;
    });
  };

  const loadReaction = (reaction: Reaction) => {
    setMode("sandbox");
    setCounts(atomTotals(reaction.reactants));
    setRunId((r) => r + 1);
  };

  const waterReaction = REACTIONS[0];
  const barReaction: Reaction | null =
    mode === "lesson"
      ? waterReaction
      : match.type === "match" || match.type === "partial"
        ? match.reaction
        : null;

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
        <div className="text-[15px] font-bold leading-tight">
          Chemical Reaction Lab
          <small className="block text-meta font-medium text-slate-400">
            {t("title")}
          </small>
        </div>
        <span className="rounded-full border border-cyan-300/35 bg-cyan-300/10 px-2.5 py-0.5 text-meta text-cyan-100">
          /reaction-lab
        </span>
        <span className="flex-1" />
        <div
          className="inline-flex rounded-full border border-white/10 bg-black/30 p-1"
          role="group"
          aria-label={t("title")}
        >
          {(
            [
              { key: "lesson", label: t("lessonChip") },
              { key: "sandbox", label: t("sandboxChip") },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setMode(item.key)}
              aria-pressed={mode === item.key}
              className={cn(
                "min-h-10 rounded-full px-3.5 text-[12.5px] font-medium transition-colors",
                mode === item.key
                  ? "bg-cyan-400 font-semibold text-cyan-950"
                  : "text-slate-300 hover:text-white",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div
        className={cn(
          "flex flex-col lg:grid lg:grid-rows-[minmax(0,1fr)_auto_auto]",
          // Chế độ bài học không có bảng nguyên tố (các bước tự cấp
          // nguyên tử) — cột trái chỉ còn danh mục phản ứng nên thu hẹp
          // lại, nhường bề ngang cho sân khấu 3D.
          mode === "lesson"
            ? "lg:grid-cols-[224px_minmax(0,1fr)_336px]"
            : "lg:grid-cols-[248px_minmax(0,1fr)_336px]",
        )}
      >
        {/* Cột nguyên tố + danh mục */}
        <ElementStrip
          showPalette={mode === "sandbox"}
          search={search}
          onSearch={setSearch}
          onAdd={addElement}
          activeReactionId={
            match.type === "match" || match.type === "partial"
              ? match.reaction.id
              : null
          }
          onLoadReaction={loadReaction}
        />

        {/* Sân khấu 3D */}
        <section
          className="relative order-2 lg:col-start-2 lg:row-start-1"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const symbol = e.dataTransfer.getData("text/plain");
            if (SANDBOX_SET.has(symbol)) addElement(symbol);
          }}
        >
          <div
            className="relative h-[340px] w-full sm:h-[400px] lg:h-full lg:min-h-[560px]"
            style={{
              background:
                "radial-gradient(90% 90% at 55% 25%, #0A1B33 0%, #04081A 62%, #02040C 100%)",
            }}
          >
            <WebGLGate unsupportedLabel={t("webglUnsupported")}>
              <LabScene
                stage={stage}
                showElectrons={showElectrons}
                showLabels={showLabels}
                reducedMotion={reducedMotion}
                resetSignal={resetSignal}
                hbondLabel={t("hbondLabel")}
                latticeCaption={t("latticeCaption")}
                rustCaption={t("rustCaption")}
                angleLabel={locale === "en" ? "104.5°" : "104,5°"}
              />
              <SceneLoadOverlay label={t("loadingScene")} variant="pill" />
            </WebGLGate>

            {/* Khay nguyên tử đã chọn */}
            {mode === "sandbox" && totalAtoms > 0 && (
              <div className="absolute left-3 top-3 z-10 flex max-w-[75%] flex-wrap items-center gap-1.5">
                <span className="text-label font-bold uppercase tracking-wider text-slate-400">
                  {t("selectedLabel")}
                </span>
                {Object.entries(counts)
                  .filter(([, n]) => n > 0)
                  .map(([symbol, n]) => (
                    <span
                      key={symbol}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0D1730]/90 py-1 pl-1.5 pr-2 text-[12.5px] font-semibold"
                    >
                      <span
                        className="grid size-5 place-items-center rounded-full text-meta font-extrabold"
                        style={{
                          background: ELEMENT_COLORS[symbol] ?? "#94a3b8",
                          color:
                            symbol === "H" || symbol === "Cl" ? "#0B1020" : "#fff",
                        }}
                      >
                        {symbol}
                      </span>
                      {symbol} ×{n}
                      <button
                        type="button"
                        aria-label={t("removeElement", { symbol })}
                        onClick={() => removeElement(symbol)}
                        className="grid size-5 place-items-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white"
                      >
                        <Minus className="size-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={t("addElement", { symbol })}
                        onClick={() => addElement(symbol)}
                        className="grid size-5 place-items-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white"
                      >
                        <Plus className="size-3" />
                      </button>
                    </span>
                  ))}
                <button
                  type="button"
                  onClick={() => setCounts({})}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full border border-white/15 bg-[#0D1730]/90 px-2.5 text-[12px] font-medium text-slate-300 hover:text-white"
                >
                  <Trash2 className="size-3.5" />
                  {t("clearAll")}
                </button>
              </div>
            )}

            {/* Điều khiển góc nhìn */}
            <div className="absolute right-3 top-3 z-10 flex gap-1.5">
              {(
                [
                  {
                    label: t("showElectrons"),
                    value: showElectrons,
                    set: setShowElectrons,
                  },
                  { label: t("showLabels"), value: showLabels, set: setShowLabels },
                ] as const
              ).map((toggle) => (
                <button
                  key={toggle.label}
                  type="button"
                  aria-pressed={toggle.value}
                  onClick={() => toggle.set(!toggle.value)}
                  className={cn(
                    "min-h-9 rounded-lg border px-2.5 text-label font-semibold",
                    toggle.value
                      ? "border-cyan-300 bg-cyan-400 text-cyan-950"
                      : "border-white/15 bg-[#0D1730]/85 text-slate-300",
                  )}
                >
                  {toggle.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setResetSignal((s) => s + 1)}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-[#0D1730]/85 px-2.5 text-label font-semibold text-slate-300 hover:text-white"
              >
                <RotateCcw className="size-3.5" />
                {t("resetView")}
              </button>
            </div>

            {mode === "sandbox" && totalAtoms === 0 && (
              <div className="pointer-events-none absolute bottom-3.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-dashed border-cyan-300/55 bg-black/60 px-3.5 py-1.5 text-[12.5px] font-semibold text-cyan-100">
                {t("dragHint")}
              </div>
            )}
          </div>
        </section>

        {/* Thanh phương trình */}
        <div
          className={cn(
            "order-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-t px-4 py-3 lg:col-span-3 lg:row-start-2",
            STAGE_BAR_DARK,
          )}
        >
          {barReaction ? (
            <>
              <EquationLine
                reaction={barReaction}
                className="text-[17px] font-bold tracking-wide"
              />
              <span className="rounded-full border border-emerald-300/30 bg-emerald-300/10 px-2.5 py-0.5 text-meta font-bold text-emerald-200">
                {t(
                  barReaction.typeKey === "synthesis"
                    ? "typeSynthesis"
                    : barReaction.typeKey === "combustion"
                      ? "typeCombustion"
                      : "typeOxidation",
                )}
              </span>
              {barReaction.simplified && (
                <span className="rounded-full border border-amber-300/35 bg-amber-300/10 px-2.5 py-0.5 text-meta font-bold text-amber-200">
                  {t("simplifiedBadge")} · Simplified
                </span>
              )}
              <span className="text-xs text-slate-400">{t("balancedNote")}</span>
            </>
          ) : (
            <span className="text-sm text-slate-400">{t("balancedNote")}</span>
          )}
        </div>

        {/* Panel giáo dục */}
        <EducationPanel
          mode={mode}
          lessonStep={lessonStep}
          onStepChange={setLessonStep}
          depth={depth}
          onDepthChange={setDepth}
          match={match}
          counts={counts}
          onReplay={() => setRunId((r) => r + 1)}
          onLessonReplay={() => setLessonRunId((r) => r + 1)}
        />

        {/* Timeline bài học */}
        {mode === "lesson" && (
          <nav
            aria-label={t("lessonStepsHeading")}
            className="order-5 flex border-t border-white/5 bg-[#090F20]/90 px-2 py-2.5 lg:col-span-3 lg:row-start-3 lg:px-4"
          >
            {WATER_LESSON_STEPS.map((step, i) => {
              const state =
                i < lessonStep ? "done" : i === lessonStep ? "on" : "todo";
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setLessonStep(i)}
                  aria-current={state === "on" ? "step" : undefined}
                  className="relative flex flex-1 flex-col items-center gap-1.5 px-1 text-center"
                >
                  <span
                    className={cn(
                      "z-10 grid size-6 place-items-center rounded-full border-2 text-meta font-bold",
                      state === "done" &&
                        "border-cyan-300 bg-cyan-950 text-cyan-100",
                      state === "on" &&
                        "border-amber-300 bg-amber-300 text-amber-950 shadow-[0_0_0_5px_rgba(255,216,77,.18)]",
                      state === "todo" &&
                        "border-white/25 bg-[#0D1730] text-slate-400",
                    )}
                  >
                    {state === "done" ? "✓" : i + 1}
                  </span>
                  <span
                    className={cn(
                      "text-label font-semibold leading-tight",
                      state === "on" ? "text-amber-200" : "text-slate-400",
                    )}
                  >
                    {L(step.title)}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function ElementStrip({
  showPalette,
  search,
  onSearch,
  onAdd,
  activeReactionId,
  onLoadReaction,
}: {
  /** Bảng nguyên tố chỉ thuộc chế độ Tự do — ở chế độ bài học, các bước
   * tự cấp nguyên tử nên bảng bị ẩn hẳn theo yêu cầu chủ sở hữu
   * (2026-12-09); danh mục phản ứng phía dưới giữ nguyên ở cả hai chế độ. */
  showPalette: boolean;
  search: string;
  onSearch: (value: string) => void;
  onAdd: (symbol: string) => void;
  activeReactionId: ReactionId | null;
  onLoadReaction: (reaction: Reaction) => void;
}) {
  const t = useTranslations("reactionLab");
  const locale = useLocale();

  const tiles = useMemo(() => {
    const query = foldText(search.trim());
    if (!query) return ELEMENTS.slice(0, 20);
    return ELEMENTS.filter(
      (e) =>
        foldText(e.symbol).includes(query) ||
        foldText(e.name).includes(query) ||
        foldText(e.nameVi).includes(query),
    ).slice(0, 24);
  }, [search]);

  return (
    <aside
      className={cn(
        "order-1 border-b lg:col-start-1 lg:row-start-1 lg:border-b-0 lg:border-r",
        STAGE_BAR_DARK,
        "bg-[#0D1730]/55",
      )}
    >
      {showPalette && (
        <div className="flex flex-col gap-3 p-3">
          <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-[12.5px] text-slate-400 focus-within:border-cyan-300/50">
            <Search className="size-3.5 flex-none" />
            <input
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="w-full bg-transparent text-slate-100 outline-none placeholder:text-slate-500"
            />
          </label>
          <h3 className="text-label font-bold uppercase tracking-widest text-slate-400">
            {t("elementsHeading")}
          </h3>
          <div className="flex gap-1.5 overflow-x-auto pb-1 lg:grid lg:grid-cols-4 lg:overflow-visible lg:pb-0">
            {tiles.map((element) => (
              <ElementTile
                key={element.number}
                element={element}
                onAdd={onAdd}
              />
            ))}
            {tiles.length === 0 && (
              <p className="text-xs text-slate-500">—</p>
            )}
          </div>
          <p className="hidden text-label leading-relaxed text-slate-400 lg:block">
            {t("stripHint")}
          </p>
        </div>
      )}
      <div className={cn("px-3 py-3", showPalette && "border-t border-white/5")}>
        <h3 className="mb-2 text-label font-bold uppercase tracking-widest text-slate-400">
          {t("catalogueHeading")}
        </h3>
        <div className="flex flex-wrap gap-1.5 lg:flex-col lg:flex-nowrap lg:gap-0.5">
          {REACTIONS.map((reaction) => {
            const Icon = REACTION_ICONS[reaction.id];
            const active = activeReactionId === reaction.id;
            return (
              <button
                key={reaction.id}
                type="button"
                onClick={() => onLoadReaction(reaction)}
                aria-pressed={active}
                title={t("loadCatalogue")}
                className={cn(
                  // flex-wrap: ở cột bài học hẹp (224px), hàng "Gỉ sắt"
                  // gồm icon + tên + phương trình + nhãn đơn giản hoá
                  // không vừa một dòng — phương trình tự xuống dòng
                  // thay vì bị cắt ở mép phải (báo 2026-12-09).
                  "flex min-h-10 flex-wrap items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] text-slate-300 transition-colors",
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
                <span className="ml-auto hidden text-meta text-slate-400 xl:inline">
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
      </div>
    </aside>
  );
}

function ElementTile({
  element,
  onAdd,
}: {
  element: ChemElement;
  onAdd: (symbol: string) => void;
}) {
  const locale = useLocale();
  const t = useTranslations("reactionLab");
  const live = SANDBOX_SET.has(element.symbol);
  const color = ELEMENT_COLORS[element.symbol];
  const darkText = element.symbol === "H" || element.symbol === "Cl";
  return (
    <button
      type="button"
      disabled={!live}
      draggable={live}
      onDragStart={(e) => e.dataTransfer.setData("text/plain", element.symbol)}
      onClick={() => onAdd(element.symbol)}
      aria-label={live ? t("addElement", { symbol: element.symbol }) : undefined}
      title={live ? t("addElement", { symbol: element.symbol }) : undefined}
      className={cn(
        "relative w-14 flex-none rounded-lg border px-1 pb-1 pt-1.5 text-center lg:w-auto",
        live
          ? "cursor-grab border-white/10 active:cursor-grabbing"
          : "cursor-not-allowed border-white/5 bg-white/[.03] text-slate-600",
      )}
      style={
        live
          ? { background: color, color: darkText ? "#0B1020" : "#ffffff" }
          : undefined
      }
    >
      <span className="absolute left-1 top-0.5 text-meta font-semibold opacity-80">
        {element.number}
      </span>
      <span className="block text-base font-bold leading-tight">
        {element.symbol}
      </span>
      <span className="block truncate text-meta opacity-85">
        {elementName(element, locale)}
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */

function EducationPanel({
  mode,
  lessonStep,
  onStepChange,
  depth,
  onDepthChange,
  match,
  counts,
  onReplay,
  onLessonReplay,
}: {
  mode: "lesson" | "sandbox";
  lessonStep: number;
  onStepChange: (step: number) => void;
  depth: DepthLevel;
  onDepthChange: (depth: DepthLevel) => void;
  match: ReturnType<typeof matchReaction>;
  counts: Record<string, number>;
  onReplay: () => void;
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
        <button
          key={item.key}
          type="button"
          onClick={() => onDepthChange(item.key)}
          aria-pressed={depth === item.key}
          className={cn(
            "min-h-9 whitespace-nowrap rounded-full px-3 text-xs font-medium transition-colors",
            depth === item.key
              ? "bg-cyan-800 font-semibold text-white shadow"
              : "text-slate-400 hover:text-slate-200",
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );

  return (
    <aside
      className={cn(
        "order-4 flex flex-col border-t p-4 lg:col-start-3 lg:row-start-1 lg:border-l lg:border-t-0",
        STAGE_BAR_DARK,
        "bg-[#0D1730]/92",
      )}
    >
      {depthControl}
      {mode === "lesson" ? (
        <LessonPanelBody
          step={lessonStep}
          depth={depth}
          onStepChange={onStepChange}
          onLessonReplay={onLessonReplay}
        />
      ) : (
        <SandboxPanelBody match={match} counts={counts} depth={depth} onReplay={onReplay} />
      )}
      <p className="mt-auto hidden pt-4 text-meta leading-relaxed text-slate-400 lg:block">
        {t("balancedNote")}
      </p>
    </aside>
  );
}

function LessonPanelBody({
  step,
  depth,
  onStepChange,
  onLessonReplay,
}: {
  step: number;
  depth: DepthLevel;
  onStepChange: (step: number) => void;
  onLessonReplay: () => void;
}) {
  const t = useTranslations("reactionLab");
  const locale = useLocale();
  const L = (text: LocalizedText) => (locale === "en" ? text.en : text.vi);
  const content = WATER_LESSON_STEPS[step];
  const isLast = step === WATER_LESSON_STEPS.length - 1;

  return (
    <div className="flex flex-1 flex-col">
      <p className="mt-3 text-label font-bold uppercase tracking-widest text-cyan-300">
        {t("stepOf", { current: step + 1, total: WATER_LESSON_STEPS.length })}
      </p>
      <h2 className="font-display mt-1.5 text-[21px] font-bold leading-snug">
        {L(content.title)}
      </h2>
      <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-200">
        {L(content.body)}
      </p>
      {step === 1 && (
        <div className="mt-3 space-y-1.5">
          {["O", "H"].map((symbol) => {
            const element = ELEMENT_BY_SYMBOL.get(symbol)!;
            const valence = element.shells[element.shells.length - 1];
            return (
              <p
                key={symbol}
                className="rounded-lg border-l-[3px] border-amber-300 bg-amber-300/[.07] px-3 py-2 text-[12.5px] text-amber-100"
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
        <div className="mt-3 rounded-r-xl border-l-[3px] border-cyan-300 bg-cyan-300/[.07] px-3 py-2.5 text-[12.5px] leading-relaxed text-cyan-50">
          {L(content.detail)}
        </div>
      )}
      <div className="mt-auto flex gap-2 pt-4">
        <button
          type="button"
          disabled={step === 0}
          onClick={() => onStepChange(step - 1)}
          className="min-h-11 flex-1 rounded-xl border border-white/15 px-3 text-[13px] font-semibold text-slate-200 transition-colors hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-35"
        >
          ← {t("prevStep")}
        </button>
        {isLast ? (
          <button
            type="button"
            onClick={onLessonReplay}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-3 text-[13.5px] font-bold text-amber-950"
          >
            <Play className="size-4" />
            {t("replay")}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onStepChange(step + 1)}
            className="min-h-11 flex-1 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-3 text-[13.5px] font-bold text-amber-950"
          >
            {t("nextStep")} · {L(WATER_LESSON_STEPS[step + 1].title)} →
          </button>
        )}
      </div>
    </div>
  );
}

function SandboxPanelBody({
  match,
  counts,
  depth,
  onReplay,
}: {
  match: ReturnType<typeof matchReaction>;
  counts: Record<string, number>;
  depth: DepthLevel;
  onReplay: () => void;
}) {
  const t = useTranslations("reactionLab");
  const locale = useLocale();
  const L = (text: LocalizedText) => (locale === "en" ? text.en : text.vi);

  if (match.type === "empty") {
    return (
      <div className="flex flex-1 flex-col">
        <h2 className="font-display mt-3.5 text-[21px] font-bold leading-snug">
          {t("emptyTitle")}
        </h2>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-200">
          {t("emptyBody")}
        </p>
      </div>
    );
  }

  if (match.type === "none") {
    const combo = Object.entries(counts)
      .filter(([, n]) => n > 0)
      .map(([symbol, n]) => `${symbol} ×${n}`)
      .join(" · ");
    return (
      <div className="flex flex-1 flex-col">
        <h2 className="font-display mt-3.5 text-[21px] font-bold leading-snug text-slate-300">
          {t("noneTitle")}
        </h2>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-300">
          {t("noneBody", { combo })}
        </p>
      </div>
    );
  }

  const reaction = match.reaction;
  const content = REACTION_CONTENT[reaction.id];
  const missingNames =
    match.type === "partial"
      ? match.missing
          .map((symbol) => {
            const el = ELEMENT_BY_SYMBOL.get(symbol);
            return el ? elementName(el, locale) : symbol;
          })
          .join(", ")
      : "";

  return (
    <div className="flex flex-1 flex-col">
      <p className="mt-3 text-label font-bold uppercase tracking-widest text-cyan-300">
        {match.type === "match" ? t("matchTitle") : t("partialTitle")}
      </p>
      <h2 className="font-display mt-1.5 text-[21px] font-bold leading-snug">
        {L(content.name)}
        {reaction.simplified && (
          <span className="ml-2 align-middle text-label font-sans font-bold uppercase tracking-wide text-amber-200">
            <span className="rounded-full border border-amber-300/35 bg-amber-300/10 px-2 py-0.5">
              {t("simplifiedBadge")}
            </span>
          </span>
        )}
      </h2>
      <p className="mt-1 text-xs text-slate-400">{L(content.tagline)}</p>
      {match.type === "partial" ? (
        <p className="mt-3 rounded-r-xl border-l-[3px] border-amber-300 bg-amber-300/[.07] px-3 py-2.5 text-[13px] leading-relaxed text-amber-100">
          {t("partialBody", {
            reaction: L(content.name),
            missing: missingNames,
          })}
        </p>
      ) : (
        <>
          <h3 className="mt-4 text-[13px] font-bold text-slate-100">
            {t("whyHeading")}
          </h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-200">
            {L(content.why[depth])}
          </p>
          <div className="mt-3 rounded-r-xl border-l-[3px] border-cyan-300 bg-cyan-300/[.07] px-3 py-2.5 text-[12.5px] leading-relaxed text-cyan-50">
            <strong className="mb-0.5 block text-cyan-100">
              {t("factHeading")}
            </strong>
            {L(content.fact)}
          </div>
          <div className="mt-auto pt-4">
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-3 text-[13.5px] font-bold text-amber-950"
            >
              <Play className="size-4" />
              {t("replay")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
