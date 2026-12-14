"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import {
  Cloud,
  Droplets,
  FlaskConical,
  Flame,
  Layers,
  LayoutGrid,
  Loader2,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  TestTube,
  Trash2,
  Wind,
  Zap,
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
  REACTION_BY_ID,
  SANDBOX_ELEMENTS,
  atomTotals,
  matchReaction,
} from "@/lib/reaction-lab/reactions";
import type { Reaction, ReactionId } from "@/lib/reaction-lab/reactions";
import {
  LESSONS,
  REACTION_CONTENT,
  BUILD_MOLECULE_CONTENT,
  BUILD_VALENCE_TEXT,
} from "@/lib/reaction-lab/content";
import { useObjectListbox } from "@/components/tools/object-listbox";
import type {
  DepthLevel,
  LessonStepContent,
  LocalizedText,
} from "@/lib/reaction-lab/content";
import {
  BUILD_ELEMENTS,
  BUILD_TARGETS,
  KNOWN_BY_ID,
  canonicalLayout,
  evaluateBuild,
  tryBond,
  usedBonds,
  valenceCapacity,
} from "@/lib/reaction-lab/build";
import type {
  BondOrder,
  BuildStatus,
  KnownMoleculeId,
} from "@/lib/reaction-lab/build";
import {
  exceedsDragThreshold,
  pointInRect,
  resolveDropAction,
} from "@/lib/reaction-lab/drag";
import type { LabDragPayload } from "@/lib/reaction-lab/drag";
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
  "methane-combustion": Flame,
  electrolysis: Zap,
  magnesium: Sun,
  "zinc-acid": TestTube,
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

type LabMode = "lesson" | "sandbox" | "build";

interface PlacedAtom {
  id: number;
  symbol: string;
  pos: [number, number, number];
}

interface BuildRefusal {
  atomId: number;
  symbol: string;
  capacity: number;
  otherSymbol: string;
  key: number;
}

const MAX_BUILD_ATOMS = 14;

/** Vị trí xoắn ốc khi đặt nguyên tử vào workspace ghép (bấm hoặc kéo-thả). */
function buildSpiralPos(idx: number): [number, number, number] {
  const angle = idx * 2.39996;
  const r = 0.85 * Math.sqrt(idx + 1);
  return [Math.cos(angle) * r, Math.sin(angle) * r * 0.72, 0];
}

/**
 * Handler gắn vào mọi nguồn kéo ở cột trái (thẻ phân tử đích, ô nguyên tử
 * ghép, ô nguyên tố Sandbox). Kéo dùng pointer events nên chạy cả chuột
 * lẫn cảm ứng; logic ngưỡng/thả nằm ở lib/reaction-lab/drag.
 */
interface DragSourceHandlers {
  onPointerDown: (
    payload: LabDragPayload,
    label: string,
  ) => (e: ReactPointerEvent) => void;
  onClickCapture: (e: ReactMouseEvent) => void;
}

/**
 * Lớp touch-action cho nguồn kéo: dưới lg cột trái là hàng cuộn ngang và
 * sân khấu nằm ngay dưới — cho cuộn ngang (pan-x), kéo dọc xuống sân khấu
 * thuộc về pointer events. Từ lg cột trái đứng dọc, sân khấu ở bên phải —
 * cho cuộn dọc (pan-y), kéo ngang sang sân khấu thuộc về pointer events.
 */
const DRAG_SOURCE_CLASS =
  "cursor-grab select-none [touch-action:pan-x] active:cursor-grabbing lg:[touch-action:pan-y]";

export function ReactionLab() {
  const t = useTranslations("reactionLab");
  const locale = useLocale();
  const reducedMotion = usePrefersReducedMotion();
  const L = (text: LocalizedText) => (locale === "en" ? text.en : text.vi);

  const [mode, setMode] = useState<LabMode>("lesson");
  const [lessonId, setLessonId] = useState<ReactionId>("water");
  const [lessonStep, setLessonStep] = useState(0);
  const [lessonRunId, setLessonRunId] = useState(0);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [depth, setDepth] = useState<DepthLevel>("simple");
  const [resetSignal, setResetSignal] = useState(0);
  const [runId, setRunId] = useState(0);
  const [search, setSearch] = useState("");

  /* ---- Build the Molecule (P2) ---- */
  const [buildAtoms, setBuildAtoms] = useState<PlacedAtom[]>([]);
  const [buildBonds, setBuildBonds] = useState<
    { a: number; b: number; order: BondOrder }[]
  >([]);
  const [buildTargetId, setBuildTargetId] = useState<string>("free");
  const [bondOrder, setBondOrder] = useState<BondOrder>(1);
  const [selectedAtomId, setSelectedAtomId] = useState<number | null>(null);
  const [refusal, setRefusal] = useState<BuildRefusal | null>(null);
  const [builtDone, setBuiltDone] = useState<Set<KnownMoleculeId>>(new Set());
  const nextAtomId = useRef(1);

  const buildStatus: BuildStatus = useMemo(
    () =>
      evaluateBuild(
        buildAtoms.map((a) => ({ id: a.id, symbol: a.symbol })),
        buildBonds,
      ),
    [buildAtoms, buildBonds],
  );

  // Trạng thái từ chối giữ nguyên (vòng đỏ + giải thích ở panel) cho tới
  // thao tác thành công tiếp theo — như mockup khung 2, không tự biến mất
  // giữa lúc người học đang đọc.

  // Vừa hoàn thành một phân tử đã biết → chụp vị trí về hình học chuẩn của
  // nó (H₂O 104,5°, CO₂ thẳng…) và ghi dấu ✓ cho phiên này.
  const prevBuildStatus = useRef<BuildStatus["type"]>("empty");
  useEffect(() => {
    if (buildStatus.type === "complete-known") {
      const molecule = buildStatus.molecule;
      if (prevBuildStatus.current !== "complete-known") {
        const layout = canonicalLayout(
          molecule,
          buildAtoms.map((a) => ({ id: a.id, symbol: a.symbol })),
          buildBonds,
        );
        setBuildAtoms((prev) =>
          prev.map((a) => {
            const pos = layout.get(a.id);
            return pos ? { ...a, pos } : a;
          }),
        );
      }
      setBuiltDone((prev) =>
        prev.has(molecule.id) ? prev : new Set(prev).add(molecule.id),
      );
    }
    prevBuildStatus.current = buildStatus.type;
  }, [buildStatus, buildAtoms, buildBonds]);

  const clearBuild = () => {
    setBuildAtoms([]);
    setBuildBonds([]);
    setSelectedAtomId(null);
    setRefusal(null);
  };

  const selectBuildTarget = (targetId: string) => {
    setBuildTargetId(targetId);
    clearBuild();
  };

  const addBuildAtom = (symbol: string) => {
    setBuildAtoms((prev) => {
      if (prev.length >= MAX_BUILD_ATOMS) return prev;
      const id = nextAtomId.current++;
      return [...prev, { id, symbol, pos: buildSpiralPos(prev.length) }];
    });
    setRefusal(null);
  };

  const removeBuildAtom = (id: number) => {
    setBuildAtoms((prev) => prev.filter((a) => a.id !== id));
    setBuildBonds((prev) => prev.filter((b) => b.a !== id && b.b !== id));
    if (selectedAtomId === id) setSelectedAtomId(null);
    setRefusal(null);
  };

  const removeLastBuildOf = (symbol: string) => {
    const last = [...buildAtoms].reverse().find((a) => a.symbol === symbol);
    if (last) removeBuildAtom(last.id);
  };

  const handleBuildAtomTap = (id: number) => {
    if (selectedAtomId === null) {
      setSelectedAtomId(id);
      return;
    }
    if (selectedAtomId === id) {
      setSelectedAtomId(null);
      return;
    }
    const atoms = buildAtoms.map((a) => ({ id: a.id, symbol: a.symbol }));
    const attempt = tryBond(atoms, buildBonds, selectedAtomId, id, bondOrder);
    if (attempt.ok) {
      setBuildBonds(attempt.bonds);
      setRefusal(null);
    } else if (attempt.reason === "exceeds") {
      const other =
        attempt.atomId === selectedAtomId
          ? buildAtoms.find((a) => a.id === id)
          : buildAtoms.find((a) => a.id === selectedAtomId);
      setRefusal({
        atomId: attempt.atomId,
        symbol: attempt.symbol,
        capacity: attempt.capacity,
        otherSymbol: other?.symbol ?? "",
        key: Date.now(),
      });
    }
    setSelectedAtomId(null);
  };

  const handleBuildAtomMove = (id: number, pos: [number, number, number]) => {
    setBuildAtoms((prev) =>
      prev.map((a) => (a.id === id ? { ...a, pos } : a)),
    );
  };

  // Điện phân nước có tỉ lệ nguyên tử trùng phản ứng tạo nước nên
  // matchReaction (chỉ đếm nguyên tử) không bao giờ trả nó — nó chỉ
  // chạy khi người học chọn từ danh mục (preset). Thả/bớt nguyên tử
  // bằng tay là preset bị huỷ và khớp tỉ lệ thường lại quyết định.
  const [presetId, setPresetId] = useState<ReactionId | null>(null);
  const match = useMemo(() => {
    if (presetId) {
      const preset = REACTION_BY_ID.get(presetId);
      if (preset) return { type: "match", reaction: preset } as const;
    }
    return matchReaction(counts);
  }, [counts, presetId]);
  const matchedId = match.type === "match" ? match.reaction.id : null;
  const prevMatched = useRef<string | null>(null);
  useEffect(() => {
    if (matchedId && matchedId !== prevMatched.current) {
      setRunId((r) => r + 1);
    }
    prevMatched.current = matchedId;
  }, [matchedId]);

  // Vào bước có cảnh phản ứng của bài học (bước 3 và bước 5; hoặc bấm
  // chạy lại) thì cảnh chạy lại từ đầu. Bài nước ở bước 3 dùng cảnh
  // liên kết vòng lặp riêng nên runId chỉ thực sự tác động ở bước 5 —
  // như trước.
  useEffect(() => {
    if (mode === "lesson" && (lessonStep === 2 || lessonStep === 4)) {
      setLessonRunId((r) => r + 1);
    }
  }, [mode, lessonStep, lessonId]);

  const lesson = LESSONS[lessonId];

  const stage: StageSpec = useMemo(() => {
    if (mode === "build") {
      return {
        kind: "build",
        atoms: buildAtoms.map((a) => ({
          id: a.id,
          symbol: a.symbol,
          position: a.pos,
          capacity: valenceCapacity(a.symbol),
          used: usedBonds(buildBonds, a.id),
        })),
        bonds: buildBonds,
        selectedId: selectedAtomId,
        refusedId: refusal?.atomId ?? null,
        completed:
          buildStatus.type === "complete-known" ||
          buildStatus.type === "complete-unknown",
        badges:
          buildStatus.type === "incomplete"
            ? buildStatus.lacking.map((l) => ({
                atomId: l.atomId,
                text: t("buildMissingLine", { symbol: l.symbol, n: l.missing }),
              }))
            : [],
      };
    }
    if (mode === "lesson") {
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
          // khác diễn lại cảnh phản ứng trong sandbox, chạy vòng lặp.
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
    }
    if (match.type === "match") {
      return { kind: "reaction", reactionId: match.reaction.id, runId };
    }
    return { kind: "idle", counts };
  }, [
    mode,
    lessonId,
    lesson,
    lessonStep,
    lessonRunId,
    match,
    runId,
    counts,
    buildAtoms,
    buildBonds,
    buildStatus,
    selectedAtomId,
    refusal,
    t,
  ]);

  const totalAtoms = Object.values(counts).reduce((a, b) => a + b, 0);

  const addElement = (symbol: string) => {
    setPresetId(null);
    setCounts((prev) => {
      const current = prev[symbol] ?? 0;
      if (current >= MAX_PER_ELEMENT) return prev;
      if (Object.values(prev).reduce((a, b) => a + b, 0) >= 30) return prev;
      return { ...prev, [symbol]: current + 1 };
    });
  };

  const removeElement = (symbol: string) => {
    setPresetId(null);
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
    setPresetId(reaction.presetOnly ? reaction.id : null);
    setCounts(atomTotals(reaction.reactants));
    setRunId((r) => r + 1);
  };

  /* ---- Kéo-thả từ cột trái vào sân khấu 3D (chuột + cảm ứng) ----
   * Trước đây chế độ ghép không có đường kéo nào: thẻ đích/ô nguyên tử là
   * nút bấm thuần, drop trên sân khấu chỉ cấp cho Sandbox, và HTML5 drag
   * của Sandbox không chạy trên cảm ứng (báo 2026-12-11). Nay kéo bằng
   * pointer events: vượt ngưỡng mới thành kéo (bấm/chạm giữ nguyên), thả
   * trong khung sân khấu thì thực hiện hành động của payload. */
  const stageRef = useRef<HTMLElement | null>(null);
  const [dragGhost, setDragGhost] = useState<{
    label: string;
    x: number;
    y: number;
    overStage: boolean;
  } | null>(null);
  const suppressNextClick = useRef(false);

  /** Thả phân tử đích vào workspace: chọn đích + gieo nguyên tử chưa nối. */
  const seedBuildTarget = (targetId: string, symbols: string[]) => {
    setBuildTargetId(targetId);
    setBuildBonds([]);
    setSelectedAtomId(null);
    setRefusal(null);
    setBuildAtoms(
      symbols.slice(0, MAX_BUILD_ATOMS).map((symbol, idx) => ({
        id: nextAtomId.current++,
        symbol,
        pos: buildSpiralPos(idx),
      })),
    );
  };

  const performDrop = (payload: LabDragPayload) => {
    const action = resolveDropAction(payload);
    if (action.type === "add-sandbox-element") addElement(action.symbol);
    else if (action.type === "add-build-atom") addBuildAtom(action.symbol);
    else seedBuildTarget(action.targetId, action.symbols);
  };

  const dragHandlers: DragSourceHandlers = {
    onPointerDown: (payload, label) => (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const startX = e.clientX;
      const startY = e.clientY;
      const pointerId = e.pointerId;
      let active = false;
      const overStage = (x: number, y: number) => {
        const rect = stageRef.current?.getBoundingClientRect();
        return rect ? pointInRect(x, y, rect) : false;
      };
      const cleanup = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
      };
      const finish = (dropped: boolean, x: number, y: number) => {
        cleanup();
        setDragGhost(null);
        if (!active) return;
        // Kéo xong thì click tổng hợp ngay sau pointerup không được cộng
        // thêm một lần nữa. Cờ tự hết hạn để không nuốt click thật kế tiếp
        // khi thả ngoài nút nguồn (lúc đó không click nào bắn ra).
        suppressNextClick.current = true;
        window.setTimeout(() => {
          suppressNextClick.current = false;
        }, 200);
        if (dropped && overStage(x, y)) performDrop(payload);
      };
      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        if (
          !active &&
          exceedsDragThreshold(ev.clientX - startX, ev.clientY - startY)
        ) {
          active = true;
        }
        if (active) {
          setDragGhost({
            label,
            x: ev.clientX,
            y: ev.clientY,
            overStage: overStage(ev.clientX, ev.clientY),
          });
        }
      };
      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId === pointerId) finish(true, ev.clientX, ev.clientY);
      };
      const onCancel = (ev: PointerEvent) => {
        if (ev.pointerId === pointerId) finish(false, ev.clientX, ev.clientY);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    },
    onClickCapture: (e) => {
      if (suppressNextClick.current) {
        suppressNextClick.current = false;
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };

  /** Bắt đầu bài học dẫn dắt của một phản ứng — luôn từ bước 1. */
  const startLesson = (id: ReactionId) => {
    setLessonId(id);
    setLessonStep(0);
    setMode("lesson");
    setLessonRunId((r) => r + 1);
  };

  const barReaction: Reaction | null =
    mode === "lesson"
      ? (REACTION_BY_ID.get(lessonId) ?? REACTIONS[0])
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
        <span className="flex-1" />
        <div
          className="inline-flex rounded-full border border-white/10 bg-black/30 p-1"
          role="group"
          aria-label={t("title")}
        >
          {(
            [
              {
                key: "lesson",
                label: `${t("lessonChip")}: ${L(REACTION_CONTENT[lessonId].name)}`,
              },
              { key: "sandbox", label: t("sandboxChip") },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setMode(item.key)}
              aria-pressed={mode === item.key}
              className={cn(
                "max-lg:min-h-11 min-h-10 rounded-full px-3.5 text-[12.5px] font-medium transition-colors",
                mode === item.key
                  ? "bg-cyan-400 font-semibold text-cyan-950"
                  : "text-slate-300 hover:text-white",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setMode("build")}
          aria-pressed={mode === "build"}
          className={cn(
            "max-lg:min-h-11 inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-bold transition-colors",
            mode === "build"
              ? "bg-gradient-to-b from-amber-300 to-amber-400 text-amber-950 shadow"
              : "border border-amber-300/50 bg-amber-300/10 text-amber-200 hover:bg-amber-300/20",
          )}
        >
          <Sparkles className="size-3.5" />
          {t("buildChip")}
        </button>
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
        {mode === "build" ? (
          <BuildStrip
            targetId={buildTargetId}
            onSelectTarget={selectBuildTarget}
            onAdd={addBuildAtom}
            builtDone={builtDone}
            dragHandlers={dragHandlers}
          />
        ) : (
          <ElementStrip
            showPalette={mode === "sandbox"}
            search={search}
            onSearch={setSearch}
            onAdd={addElement}
            dragHandlers={dragHandlers}
            mode={mode === "lesson" ? "lesson" : "sandbox"}
            activeReactionId={
              mode === "lesson"
                ? lessonId
                : match.type === "match" || match.type === "partial"
                  ? match.reaction.id
                  : null
            }
            onLoadReaction={loadReaction}
            onStartLesson={startLesson}
          />
        )}

        {/* Sân khấu 3D — đích thả của kéo-thả pointer (xem dragHandlers) */}
        <section
          ref={stageRef}
          className={cn(
            "relative order-2 lg:col-start-2 lg:row-start-1",
            dragGhost?.overStage && "ring-2 ring-inset ring-cyan-300/70",
          )}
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
                onBuildAtomTap={handleBuildAtomTap}
                onBuildAtomMove={handleBuildAtomMove}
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
                        className="max-lg:min-h-11 max-lg:min-w-11 grid size-5 place-items-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white"
                      >
                        <Minus className="size-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={t("addElement", { symbol })}
                        onClick={() => addElement(symbol)}
                        className="max-lg:min-h-11 max-lg:min-w-11 grid size-5 place-items-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white"
                      >
                        <Plus className="size-3" />
                      </button>
                    </span>
                  ))}
                <button
                  type="button"
                  onClick={() => { setPresetId(null); setCounts({}); }}
                  className="max-lg:min-h-11 inline-flex min-h-8 items-center gap-1 rounded-full border border-white/15 bg-[#0D1730]/90 px-2.5 text-[12px] font-medium text-slate-300 hover:text-white"
                >
                  <Trash2 className="size-3.5" />
                  {t("clearAll")}
                </button>
              </div>
            )}

            {/* Điều khiển góc nhìn — chỉ còn Đặt lại góc; hai nút
                Electron/Nhãn đã gỡ 2026-12-11, cảnh giữ mặc định hiện. */}
            <div className="absolute right-3 top-3 z-10 flex gap-1.5">
              <button
                type="button"
                onClick={() => setResetSignal((s) => s + 1)}
                className="max-lg:min-h-11 inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-[#0D1730]/85 px-2.5 text-label font-semibold text-slate-300 hover:text-white"
              >
                <RotateCcw className="size-3.5" />
                {t("resetView")}
              </button>
            </div>

            {/* Khay nguyên tử đã đặt ở chế độ ghép */}
            {mode === "build" && buildAtoms.length > 0 && (
              <div className="absolute left-3 top-3 z-10 flex max-w-[75%] flex-wrap items-center gap-1.5">
                <span className="text-label font-bold uppercase tracking-wider text-slate-400">
                  {t("buildPlacedLabel")}
                </span>
                {BUILD_ELEMENTS.filter(
                  (symbol) => buildAtoms.some((a) => a.symbol === symbol),
                ).map((symbol) => {
                  const n = buildAtoms.filter((a) => a.symbol === symbol).length;
                  return (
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
                        onClick={() => removeLastBuildOf(symbol)}
                        className="max-lg:min-h-11 max-lg:min-w-11 grid size-5 place-items-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white"
                      >
                        <Minus className="size-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={t("addElement", { symbol })}
                        onClick={() => addBuildAtom(symbol)}
                        className="max-lg:min-h-11 max-lg:min-w-11 grid size-5 place-items-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white"
                      >
                        <Plus className="size-3" />
                      </button>
                    </span>
                  );
                })}
                <button
                  type="button"
                  onClick={clearBuild}
                  className="max-lg:min-h-11 inline-flex min-h-8 items-center gap-1 rounded-full border border-white/15 bg-[#0D1730]/90 px-2.5 text-[12px] font-medium text-slate-300 hover:text-white"
                >
                  <Trash2 className="size-3.5" />
                  {t("clearAll")}
                </button>
              </div>
            )}

            {/* Chọn bậc liên kết — overlay desktop ở chế độ ghép */}
            {mode === "build" && (
              <div className="absolute right-3 top-16 z-10 hidden items-center gap-1.5 lg:flex">
                <span className="text-label font-bold uppercase tracking-wider text-slate-400">
                  {t("bondOrderLabel")}
                </span>
                <BondOrderControl value={bondOrder} onChange={setBondOrder} />
              </div>
            )}

            {/* Chú thích chấm hoá trị */}
            {mode === "build" && buildAtoms.length > 0 && (
              <div className="absolute bottom-3 left-3 z-10 hidden items-center gap-3.5 rounded-full border border-white/10 bg-black/60 px-3 py-1.5 text-label text-slate-300 sm:flex">
                <span>
                  <span className="mr-1.5 inline-block size-2 rounded-full bg-amber-300 align-[-1px]" />
                  {t("buildLegendFilled")}
                </span>
                <span>
                  <span className="mr-1.5 inline-block size-2 rounded-full border-[1.5px] border-dashed border-slate-300 align-[-1px]" />
                  {t("buildLegendOpen")}
                </span>
              </div>
            )}

            {mode === "build" && buildAtoms.length === 0 && (
              <div className="pointer-events-none absolute bottom-3.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-dashed border-cyan-300/55 bg-black/60 px-3.5 py-1.5 text-[12.5px] font-semibold text-cyan-100">
                {t("buildDragHint")}
              </div>
            )}

            {mode === "sandbox" && totalAtoms === 0 && (
              <div className="pointer-events-none absolute bottom-3.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-dashed border-cyan-300/55 bg-black/60 px-3.5 py-1.5 text-[12.5px] font-semibold text-cyan-100">
                {t("dragHint")}
              </div>
            )}
          </div>

          {/* Hàng chọn bậc liên kết ở mobile — nằm dưới canvas, trên panel */}
          {mode === "build" && (
            <div className="border-t border-white/10 bg-[#0D1730]/70 px-3.5 py-2.5 lg:hidden">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-label font-bold uppercase tracking-wider text-slate-400">
                  {t("bondOrderLabel")}
                </span>
                <BondOrderControl value={bondOrder} onChange={setBondOrder} />
                <span className="w-full text-label leading-relaxed text-slate-400">
                  {t("bondRowNote")}
                </span>
              </div>
              <p className="mt-2 border-t border-cyan-300/20 pt-2 text-label font-semibold uppercase tracking-wider text-cyan-200">
                ↓ {t("buildPanelBelowNote")}
              </p>
            </div>
          )}
        </section>

        {/* Thanh phương trình / trạng thái ghép */}
        <div
          className={cn(
            "order-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-t px-4 py-3 lg:col-span-3 lg:row-start-2",
            STAGE_BAR_DARK,
          )}
        >
          {mode === "build" ? (
            <BuildStatusBar
              targetId={buildTargetId}
              status={buildStatus}
              refusal={refusal}
              bonds={buildBonds}
            />
          ) : barReaction ? (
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
                      : barReaction.typeKey === "decomposition"
                        ? "typeDecomposition"
                        : barReaction.typeKey === "displacement"
                          ? "typeDisplacement"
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
          lessonSteps={lesson.steps}
          lessonAtomElements={lesson.atomElements}
          lessonStep={lessonStep}
          onStepChange={setLessonStep}
          depth={depth}
          onDepthChange={setDepth}
          match={match}
          counts={counts}
          onReplay={() => setRunId((r) => r + 1)}
          onLessonReplay={() => setLessonRunId((r) => r + 1)}
          onGoBuild={() => setMode("build")}
          buildStatus={buildStatus}
          buildRefusal={refusal}
          buildBondOrder={bondOrder}
          buildSelectedAtom={
            selectedAtomId !== null
              ? (buildAtoms.find((a) => a.id === selectedAtomId) ?? null)
              : null
          }
          onBuildRestart={clearBuild}
          onBuildAnother={() => selectBuildTarget("free")}
          onBuildSeeReaction={(reaction: Reaction) => loadReaction(reaction)}
          onBuildRemoveSelected={() => {
            if (selectedAtomId !== null) removeBuildAtom(selectedAtomId);
          }}
          onBuildCancelSelect={() => setSelectedAtomId(null)}
        />

        {/* Timeline bài học */}
        {mode === "lesson" && (
          <nav
            aria-label={t("lessonStepsHeading", {
              name: L(REACTION_CONTENT[lessonId].name),
            })}
            className="order-5 flex border-t border-white/5 bg-[#090F20]/90 px-2 py-2.5 lg:col-span-3 lg:row-start-3 lg:px-4"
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

      {/* Chip ma đi theo con trỏ khi đang kéo từ cột trái */}
      {dragGhost && (
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-[130%] rounded-full border px-3 py-1 text-[13px] font-bold shadow-lg",
            dragGhost.overStage
              ? "border-cyan-300 bg-cyan-400 text-cyan-950"
              : "border-white/25 bg-[#0D1730]/95 text-white",
          )}
          style={{ left: dragGhost.x, top: dragGhost.y }}
        >
          <Formula formula={dragGhost.label} />
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function ElementStrip({
  showPalette,
  search,
  onSearch,
  onAdd,
  mode,
  activeReactionId,
  onLoadReaction,
  onStartLesson,
  dragHandlers,
}: {
  /** Bảng nguyên tố chỉ thuộc chế độ Tự do — ở chế độ bài học, các bước
   * tự cấp nguyên tử nên bảng bị ẩn hẳn theo yêu cầu chủ sở hữu
   * (2026-12-09); danh mục phản ứng phía dưới giữ nguyên ở cả hai chế độ.
   * Ở chế độ bài học, bấm một mục trong danh mục là bắt đầu bài học của
   * phản ứng đó; ở chế độ Tự do là nạp tổ hợp vào sandbox như trước. */
  showPalette: boolean;
  search: string;
  onSearch: (value: string) => void;
  onAdd: (symbol: string) => void;
  mode: "lesson" | "sandbox";
  activeReactionId: ReactionId | null;
  onLoadReaction: (reaction: Reaction) => void;
  onStartLesson: (id: ReactionId) => void;
  dragHandlers: DragSourceHandlers;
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

  // Chọn phản ứng bằng bàn phím (audit P2-6): danh mục là listbox —
  // một điểm dừng Tab, mũi tên di chuyển, Enter nạp/bắt đầu bài học.
  const reactionListbox = useObjectListbox({
    count: REACTIONS.length,
    selectedIndex: REACTIONS.findIndex(
      (reaction) => reaction.id === activeReactionId,
    ),
  });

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
                dragHandlers={dragHandlers}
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
        <div
          {...reactionListbox.containerProps}
          aria-label={t("objectListLabel")}
          className="flex flex-wrap gap-1.5 lg:flex-col lg:flex-nowrap lg:gap-0.5"
        >
          {REACTIONS.map((reaction, index) => {
            const Icon = REACTION_ICONS[reaction.id];
            const active = activeReactionId === reaction.id;
            return (
              <button
                key={reaction.id}
                type="button"
                {...reactionListbox.getItemProps(index, active)}
                onClick={() =>
                  mode === "lesson"
                    ? onStartLesson(reaction.id)
                    : onLoadReaction(reaction)
                }
                title={mode === "lesson" ? t("startLesson") : t("loadCatalogue")}
                className={cn(
                  // flex-wrap: ở cột bài học hẹp (224px), hàng "Gỉ sắt"
                  // gồm icon + tên + phương trình + nhãn đơn giản hoá
                  // không vừa một dòng — phương trình tự xuống dòng
                  // thay vì bị cắt ở mép phải (báo 2026-12-09).
                  "flex min-h-11 flex-wrap items-center gap-2 rounded-lg px-2.5 py-1.5 lg:min-h-10 text-left text-[12.5px] text-slate-300 transition-colors",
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
  dragHandlers,
}: {
  element: ChemElement;
  onAdd: (symbol: string) => void;
  dragHandlers: DragSourceHandlers;
}) {
  const locale = useLocale();
  const t = useTranslations("reactionLab");
  const live = SANDBOX_SET.has(element.symbol);
  const color = ELEMENT_COLORS[element.symbol];
  const darkText =
    element.symbol === "H" || element.symbol === "Cl" || element.symbol === "Mg";
  return (
    <button
      type="button"
      disabled={!live}
      onPointerDown={
        live
          ? dragHandlers.onPointerDown(
              { kind: "sandbox-element", symbol: element.symbol },
              element.symbol,
            )
          : undefined
      }
      onClickCapture={dragHandlers.onClickCapture}
      onClick={() => onAdd(element.symbol)}
      aria-label={live ? t("addElement", { symbol: element.symbol }) : undefined}
      title={live ? t("addElement", { symbol: element.symbol }) : undefined}
      className={cn(
        "relative w-14 flex-none rounded-lg border px-1 pb-1 pt-1.5 text-center lg:w-auto",
        live
          ? cn("border-white/10", DRAG_SOURCE_CLASS)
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
  lessonSteps,
  lessonAtomElements,
  lessonStep,
  onStepChange,
  depth,
  onDepthChange,
  match,
  counts,
  onReplay,
  onLessonReplay,
  onGoBuild,
  buildStatus,
  buildRefusal,
  buildBondOrder,
  buildSelectedAtom,
  onBuildRestart,
  onBuildAnother,
  onBuildSeeReaction,
  onBuildRemoveSelected,
  onBuildCancelSelect,
}: {
  mode: LabMode;
  lessonSteps: LessonStepContent[];
  lessonAtomElements: [string, string];
  lessonStep: number;
  onStepChange: (step: number) => void;
  depth: DepthLevel;
  onDepthChange: (depth: DepthLevel) => void;
  match: ReturnType<typeof matchReaction>;
  counts: Record<string, number>;
  onReplay: () => void;
  onLessonReplay: () => void;
  onGoBuild: () => void;
  buildStatus: BuildStatus;
  buildRefusal: BuildRefusal | null;
  buildBondOrder: BondOrder;
  buildSelectedAtom: PlacedAtom | null;
  onBuildRestart: () => void;
  onBuildAnother: () => void;
  onBuildSeeReaction: (reaction: Reaction) => void;
  onBuildRemoveSelected: () => void;
  onBuildCancelSelect: () => void;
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
            "max-lg:min-h-11 min-h-9 whitespace-nowrap rounded-full px-3 text-xs font-medium transition-colors",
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
          steps={lessonSteps}
          atomElements={lessonAtomElements}
          step={lessonStep}
          depth={depth}
          onStepChange={onStepChange}
          onLessonReplay={onLessonReplay}
          onGoBuild={onGoBuild}
        />
      ) : mode === "build" ? (
        <BuildPanelBody
          status={buildStatus}
          refusal={buildRefusal}
          depth={depth}
          bondOrder={buildBondOrder}
          selectedAtom={buildSelectedAtom}
          onRestart={onBuildRestart}
          onAnother={onBuildAnother}
          onSeeReaction={onBuildSeeReaction}
          onRemoveSelected={onBuildRemoveSelected}
          onCancelSelect={onBuildCancelSelect}
        />
      ) : (
        <SandboxPanelBody
          match={match}
          counts={counts}
          depth={depth}
          onReplay={onReplay}
          onGoBuild={onGoBuild}
        />
      )}
      <p className="mt-auto hidden pt-4 text-meta leading-relaxed text-slate-400 lg:block">
        {t("balancedNote")}
      </p>
    </aside>
  );
}

function LessonPanelBody({
  steps,
  atomElements,
  step,
  depth,
  onStepChange,
  onLessonReplay,
  onGoBuild,
}: {
  steps: LessonStepContent[];
  atomElements: [string, string];
  step: number;
  depth: DepthLevel;
  onStepChange: (step: number) => void;
  onLessonReplay: () => void;
  onGoBuild: () => void;
}) {
  const t = useTranslations("reactionLab");
  const locale = useLocale();
  const L = (text: LocalizedText) => (locale === "en" ? text.en : text.vi);
  const content = steps[step];
  const isLast = step === steps.length - 1;

  return (
    <div className="flex flex-1 flex-col">
      <p className="mt-3 text-label font-bold uppercase tracking-widest text-cyan-300">
        {t("stepOf", { current: step + 1, total: steps.length })}
      </p>
      <h2 className="font-display mt-1.5 text-[21px] font-bold leading-snug">
        {L(content.title)}
      </h2>
      <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-200">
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
            className="min-h-11 flex-[1.5] whitespace-nowrap rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-2 text-[13px] font-bold text-amber-950"
          >
            {t("nextStep")} · {L(steps[step + 1].title)} →
          </button>
        )}
      </div>
      {isLast && (
        <button
          type="button"
          onClick={onGoBuild}
          className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300/45 bg-amber-300/[.06] px-3 text-[13px] font-semibold text-amber-200 transition-colors hover:bg-amber-300/[.12]"
        >
          <Sparkles className="size-4" />
          {t("buildEntryButton")}
        </button>
      )}
    </div>
  );
}

function SandboxPanelBody({
  match,
  counts,
  depth,
  onReplay,
  onGoBuild,
}: {
  match: ReturnType<typeof matchReaction>;
  counts: Record<string, number>;
  depth: DepthLevel;
  onReplay: () => void;
  onGoBuild: () => void;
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
        <div className="mt-auto pt-4">
          <button
            type="button"
            onClick={onGoBuild}
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300/45 bg-amber-300/[.06] px-3 text-[13px] font-semibold text-amber-200 transition-colors hover:bg-amber-300/[.12]"
          >
            <Sparkles className="size-4" />
            {t("buildEntryButton")}
          </button>
        </div>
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

/* ------------------------------------------------------------------ */
/*  Build the Molecule (P2)                                            */
/* ------------------------------------------------------------------ */

function BondOrderControl({
  value,
  onChange,
}: {
  value: BondOrder;
  onChange: (order: BondOrder) => void;
}) {
  const t = useTranslations("reactionLab");
  const options = [
    { order: 1 as BondOrder, label: t("bondSingle") },
    { order: 2 as BondOrder, label: t("bondDouble") },
    { order: 3 as BondOrder, label: t("bondTriple") },
  ];
  return (
    <div
      className="inline-flex rounded-lg border border-white/15 bg-[#0D1730]/85 p-0.5"
      role="group"
      aria-label={t("bondOrderLabel")}
    >
      {options.map((option) => (
        <button
          key={option.order}
          type="button"
          aria-pressed={value === option.order}
          onClick={() => onChange(option.order)}
          className={cn(
            "max-lg:min-h-11 min-h-9 rounded-md px-2.5 text-label font-semibold transition-colors",
            value === option.order
              ? "bg-cyan-400 text-cyan-950"
              : "text-slate-300 hover:text-white",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function BuildStrip({
  targetId,
  onSelectTarget,
  onAdd,
  builtDone,
  dragHandlers,
}: {
  targetId: string;
  onSelectTarget: (targetId: string) => void;
  onAdd: (symbol: string) => void;
  builtDone: Set<KnownMoleculeId>;
  dragHandlers: DragSourceHandlers;
}) {
  const t = useTranslations("reactionLab");
  const locale = useLocale();
  const L = (text: LocalizedText) => (locale === "en" ? text.en : text.vi);

  return (
    <aside className="order-1 border-b border-white/10 bg-[#0D1730]/55 lg:col-start-1 lg:row-start-1 lg:border-b-0 lg:border-r">
      <div className="flex flex-col gap-3 p-3">
        <h3 className="text-label font-bold uppercase tracking-widest text-slate-400">
          {t("targetsHeading")}
        </h3>
        <div className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
          {BUILD_TARGETS.map((target) => {
            const molecule = target.moleculeId
              ? KNOWN_BY_ID.get(target.moleculeId)!
              : null;
            const content = molecule ? BUILD_MOLECULE_CONTENT[molecule.id] : null;
            const active = targetId === target.id;
            const done = molecule ? builtDone.has(molecule.id) : false;
            return (
              <button
                key={target.id}
                type="button"
                onPointerDown={dragHandlers.onPointerDown(
                  { kind: "build-target", targetId: target.id },
                  molecule ? molecule.formula : t("freeBuildName"),
                )}
                onClickCapture={dragHandlers.onClickCapture}
                onClick={() => onSelectTarget(target.id)}
                aria-pressed={active}
                className={cn(
                  "flex min-w-[9.5rem] items-start gap-2 rounded-lg px-2.5 py-2 text-left transition-colors lg:min-w-0",
                  DRAG_SOURCE_CLASS,
                  active
                    ? "border border-amber-300/40 bg-amber-300/[.08]"
                    : "border border-transparent hover:bg-white/5",
                )}
              >
                <span className="min-w-10 pt-px text-[13.5px] font-extrabold text-white">
                  {molecule ? <Formula formula={molecule.formula} /> : "✦"}
                </span>
                <span className="min-w-0">
                  <span
                    className={cn(
                      "block text-[12.5px] font-semibold leading-snug",
                      active ? "text-amber-100" : "text-slate-200",
                    )}
                  >
                    {content ? L(content.name) : t("freeBuildName")}
                    {target.outsideSandbox && (
                      <span className="ml-1.5 inline-block rounded-full border border-amber-300/45 bg-amber-300/[.08] px-1.5 py-px align-middle text-meta font-bold uppercase tracking-wide text-amber-200">
                        {t("outsideSandboxTag")}
                      </span>
                    )}
                  </span>
                  <span className="block text-meta leading-snug text-slate-400">
                    {content ? L(content.pattern) : t("freeBuildPattern")}
                  </span>
                </span>
                {done && (
                  <span
                    className="ml-auto pt-0.5 font-extrabold text-emerald-300"
                    title={t("buildDoneMark")}
                    aria-label={t("buildDoneMark")}
                  >
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <h3 className="text-label font-bold uppercase tracking-widest text-slate-400">
          {t("buildAtomsHeading")}
        </h3>
        <div className="flex gap-1.5 overflow-x-auto pb-1 lg:grid lg:grid-cols-4 lg:overflow-visible lg:pb-0">
          {BUILD_ELEMENTS.map((symbol) => {
            const element = ELEMENT_BY_SYMBOL.get(symbol)!;
            return (
              <button
                key={symbol}
                type="button"
                onPointerDown={dragHandlers.onPointerDown(
                  { kind: "build-atom", symbol },
                  symbol,
                )}
                onClickCapture={dragHandlers.onClickCapture}
                onClick={() => onAdd(symbol)}
                aria-label={t("addElement", { symbol })}
                title={t("addElement", { symbol })}
                className={cn(
                  "relative w-14 flex-none rounded-lg border border-white/10 px-1 pb-1 pt-1.5 text-center lg:w-auto",
                  DRAG_SOURCE_CLASS,
                )}
                style={{
                  background: ELEMENT_COLORS[symbol],
                  color: symbol === "H" || symbol === "Cl" ? "#0B1020" : "#ffffff",
                }}
              >
                <span className="absolute left-1 top-0.5 text-meta font-semibold opacity-80">
                  {element.number}
                </span>
                <span className="block text-base font-bold leading-tight">{symbol}</span>
                <span className="block truncate text-meta opacity-85">
                  {t("elementNeeds", { n: valenceCapacity(symbol) })}
                </span>
              </button>
            );
          })}
          {["Na", "Fe"].map((symbol) => {
            const element = ELEMENT_BY_SYMBOL.get(symbol)!;
            return (
              <div
                key={symbol}
                aria-disabled="true"
                className="relative w-14 flex-none rounded-lg border border-white/5 bg-white/[.03] px-1 pb-1 pt-1.5 text-center text-slate-600 lg:w-auto"
              >
                <span className="absolute left-1 top-0.5 text-meta font-semibold opacity-80">
                  {element.number}
                </span>
                <span className="block text-base font-bold leading-tight">{symbol}</span>
                <span className="block truncate text-meta opacity-85">
                  {symbol === "Na" ? t("elementIonic") : t("elementMetal")}
                </span>
              </div>
            );
          })}
        </div>
        <p className="hidden text-label leading-relaxed text-slate-400 lg:block">
          {t("buildStripHint")}
        </p>
      </div>
    </aside>
  );
}

function BuildStatusBar({
  targetId,
  status,
  refusal,
  bonds,
}: {
  targetId: string;
  status: BuildStatus;
  refusal: BuildRefusal | null;
  bonds: { a: number; b: number; order: BondOrder }[];
}) {
  const t = useTranslations("reactionLab");
  const locale = useLocale();
  const L = (text: LocalizedText) => (locale === "en" ? text.en : text.vi);

  const target = BUILD_TARGETS.find((x) => x.id === targetId);
  const molecule = target?.moleculeId ? KNOWN_BY_ID.get(target.moleculeId)! : null;
  const content = molecule ? BUILD_MOLECULE_CONTENT[molecule.id] : null;

  let pill: { text: string; className: string };
  if (refusal) {
    pill = {
      text: t("buildStatusExceeded"),
      className: "border-red-300/40 bg-red-300/10 text-red-200",
    };
  } else if (status.type === "empty") {
    pill = {
      text: t("buildStatusEmpty"),
      className: "border-white/15 bg-white/5 text-slate-300",
    };
  } else if (status.type === "incomplete") {
    pill = {
      text: t("buildStatusIncomplete"),
      className: "border-amber-300/40 bg-amber-300/10 text-amber-200",
    };
  } else if (status.type === "complete-known") {
    pill = {
      text: t("buildStatusKnown"),
      className: "border-emerald-300/35 bg-emerald-300/10 text-emerald-200",
    };
  } else {
    pill = {
      text: t("buildStatusUnknown"),
      className: "border-violet-300/40 bg-violet-300/10 text-violet-200",
    };
  }

  let note: string | null = null;
  if (refusal) {
    note = `${refusal.symbol}: ${usedBonds(bonds, refusal.atomId)}/${refusal.capacity}`;
  } else if (status.type === "incomplete") {
    if (status.components > 1) {
      note = t("buildComponentsNote", { n: status.components });
    } else if (status.lacking.length > 0) {
      const first = status.lacking[0];
      note = t("buildMissingLine", { symbol: first.symbol, n: first.missing });
    }
  } else if (status.type === "complete-known") {
    const total = status.molecule.atoms.reduce(
      (acc, symbol) => acc + valenceCapacity(symbol),
      0,
    );
    note = t("buildBondsCount", {
      done: bonds.reduce((acc, b) => acc + b.order, 0),
      total: total / 2,
    });
  }

  return (
    <>
      <span className="text-[15px] font-bold tracking-wide">
        {molecule && content ? (
          <>
            {t("buildStatusTargetLead")}{" "}
            <Formula formula={molecule.formula} /> · {L(content.name)}
          </>
        ) : (
          t("buildStatusFree")
        )}
      </span>
      <span
        className={cn(
          "rounded-full border px-2.5 py-0.5 text-meta font-bold",
          pill.className,
        )}
      >
        {pill.text}
      </span>
      {note && <span className="text-xs text-slate-400">{note}</span>}
    </>
  );
}

/** Phân tử đã biết nào có phản ứng tương ứng trong Sandbox — để nối hai chế độ. */
const MOLECULE_TO_REACTION: Partial<Record<KnownMoleculeId, ReactionId>> = {
  h2o: "water",
  co2: "carbon-dioxide",
  nh3: "ammonia",
};

function BuildPanelBody({
  status,
  refusal,
  depth,
  bondOrder,
  selectedAtom,
  onRestart,
  onAnother,
  onSeeReaction,
  onRemoveSelected,
  onCancelSelect,
}: {
  status: BuildStatus;
  refusal: BuildRefusal | null;
  depth: DepthLevel;
  bondOrder: BondOrder;
  selectedAtom: PlacedAtom | null;
  onRestart: () => void;
  onAnother: () => void;
  onSeeReaction: (reaction: Reaction) => void;
  onRemoveSelected: () => void;
  onCancelSelect: () => void;
}) {
  const t = useTranslations("reactionLab");
  const locale = useLocale();
  const L = (text: LocalizedText) => (locale === "en" ? text.en : text.vi);

  const boxClass = {
    warn: "border-amber-300 bg-amber-300/[.07] text-amber-100",
    bad: "border-red-300 bg-red-300/[.08] text-red-100",
    ok: "border-emerald-300 bg-emerald-300/[.08] text-emerald-50",
    unk: "border-violet-300 bg-violet-300/[.08] text-violet-100",
    info: "border-cyan-300 bg-cyan-300/[.07] text-cyan-50",
  } as const;

  const box = (kind: keyof typeof boxClass, children: React.ReactNode) => (
    <div
      className={cn(
        "mt-3 rounded-r-xl border-l-[3px] px-3 py-2.5 text-[12.5px] leading-relaxed",
        boxClass[kind],
      )}
    >
      {children}
    </div>
  );

  let body: React.ReactNode;
  if (refusal) {
    body = (
      <>
        <h2 className="font-display mt-3.5 text-[21px] font-bold leading-snug">
          {t("buildExceededTitle")}
        </h2>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-200">
          {t("buildExceededBody", {
            symbol: refusal.symbol,
            capacity: refusal.capacity,
          })}
        </p>
        {box(
          "bad",
          <>
            <strong>{t("buildStatusExceeded")}.</strong>{" "}
            {refusal.symbol}: {refusal.capacity}/{refusal.capacity}
          </>,
        )}
        {refusal.symbol === "O" && refusal.otherSymbol === "H" &&
          box("info", t("buildHydroniumNote"))}
      </>
    );
  } else if (status.type === "empty") {
    body = (
      <>
        <h2 className="font-display mt-3.5 text-[21px] font-bold leading-snug">
          {t("buildEmptyTitle")}
        </h2>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-200">
          {t("buildEmptyBody")}
        </p>
        <h3 className="mt-4 text-[13px] font-bold text-slate-100">
          {L(BUILD_VALENCE_TEXT[depth].title)}
        </h3>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-300">
          {L(BUILD_VALENCE_TEXT[depth].body)}
        </p>
      </>
    );
  } else if (status.type === "incomplete") {
    body = (
      <>
        <h2 className="font-display mt-3.5 text-[21px] font-bold leading-snug">
          {L(BUILD_VALENCE_TEXT[depth].title)}
        </h2>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-200">
          {L(BUILD_VALENCE_TEXT[depth].body)}
        </p>
        {box(
          "warn",
          <>
            <strong>{t("buildIncompleteTitle")}:</strong>{" "}
            {status.lacking.length > 0
              ? status.lacking
                  .slice(0, 3)
                  .map((l) =>
                    t("buildMissingLine", { symbol: l.symbol, n: l.missing }),
                  )
                  .join(" · ")
              : t("buildComponentsNote", { n: status.components })}
          </>,
        )}
        {status.lacking.length > 0 && status.components > 1 &&
          box("warn", t("buildComponentsNote", { n: status.components }))}
      </>
    );
  } else if (status.type === "complete-known") {
    const molecule = status.molecule;
    const content = BUILD_MOLECULE_CONTENT[molecule.id];
    const reactionId = MOLECULE_TO_REACTION[molecule.id];
    const reaction = reactionId ? REACTION_BY_ID.get(reactionId) : undefined;
    body = (
      <>
        <p className="mt-3 text-label font-bold uppercase tracking-widest text-emerald-300">
          {t("buildStatusKnown")}
        </p>
        <h2 className="font-display mt-1.5 text-[21px] font-bold leading-snug">
          {t("buildKnownTitle", { name: L(content.name) })}{" "}
          <span className="text-slate-400">
            (<Formula formula={molecule.formula} />)
          </span>
        </h2>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-200">
          {L(content.fact)}
        </p>
        {box("ok", t("buildKnownBody"))}
        {depth !== "simple" &&
          box("info", L(content.shape))}
        <div className="mt-auto flex flex-col gap-2 pt-4">
          <button
            type="button"
            onClick={onAnother}
            className="min-h-11 rounded-xl bg-gradient-to-b from-amber-300 to-amber-400 px-3 text-[13.5px] font-bold text-amber-950"
          >
            {t("buildAnother")} →
          </button>
          {reaction && (
            <button
              type="button"
              onClick={() => onSeeReaction(reaction)}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-cyan-300/45 bg-cyan-300/[.06] px-3 text-[13px] font-semibold text-cyan-100 transition-colors hover:bg-cyan-300/[.12]"
            >
              {t("buildSeeReaction", { name: L(content.name) })}
            </button>
          )}
        </div>
      </>
    );
  } else {
    body = (
      <>
        <h2 className="font-display mt-3.5 text-[21px] font-bold leading-snug text-violet-100">
          {t("buildUnknownTitle")}
        </h2>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-200">
          {t("buildUnknownBody")}
        </p>
        {box("unk", t("buildStatusUnknown"))}
      </>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      {body}
      {selectedAtom && !refusal && (
        <div className="mt-3 rounded-r-xl border-l-[3px] border-cyan-300 bg-cyan-300/[.07] px-3 py-2.5 text-[12.5px] leading-relaxed text-cyan-50">
          <p>
            {t("buildSelectedNote", {
              symbol: selectedAtom.symbol,
              order: bondOrder,
            })}
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={onCancelSelect}
              className="max-lg:min-h-11 min-h-9 flex-1 rounded-lg border border-white/15 px-2 text-xs font-semibold text-slate-100 hover:bg-white/5"
            >
              {t("buildCancelSelect")}
            </button>
            <button
              type="button"
              onClick={onRemoveSelected}
              className="max-lg:min-h-11 min-h-9 flex-1 rounded-lg border border-red-300/40 px-2 text-xs font-semibold text-red-200 hover:bg-red-300/10"
            >
              {t("buildRemoveSelected")}
            </button>
          </div>
        </div>
      )}
      {status.type !== "empty" && status.type !== "complete-known" && (
        <div className="mt-auto pt-4">
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 px-3 text-[13px] font-semibold text-slate-200 transition-colors hover:bg-white/5"
          >
            <RotateCcw className="size-4" />
            {t("buildRestart")}
          </button>
        </div>
      )}
    </div>
  );
}
