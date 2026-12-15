"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Eye,
  GraduationCap,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  Telescope,
  X,
} from "lucide-react";

import { Link } from "@/i18n/navigation";
import { findCatalogEntry } from "@/lib/night-sky/catalog";
import {
  CONSTELLATION_STORIES,
  LEARN_LESSONS,
  NUMBERED_LESSONS,
  resolveLearnAnchor,
  type LearnLesson,
} from "@/lib/night-sky/learn-content";
import {
  starRadiusForMag,
  type ProjectedFigure,
} from "@/lib/night-sky/learn-geometry";
import { LEARN_STARS } from "@/lib/night-sky/learn-stars-data";
import type { LessonTonight } from "@/lib/night-sky/learn-tonight";
import {
  constellationLearned,
  numberedProgress,
  type LearnProgressState,
} from "@/lib/night-sky/learn-progress";
import { skyTargetForCatalogId } from "@/lib/night-sky/story";
import {
  fmtDegrees,
  fmtEventTime,
} from "@/components/night-sky/sky-format";
import { cn } from "@/lib/utils";

/**
 * Panel của chế độ "Học chòm sao" (PR-G) — chiếm đúng vị trí cột
 * panel của trang (desktop) / bottom sheet (mobile) khi chế độ học
 * mở, theo cùng ngôn ngữ thẻ câu chuyện của PR-B. Bốn mặt:
 * danh sách bài (lộ trình), sổ tay, chi tiết sổ tay, và bài học 7
 * nhịp. Mọi trạng thái học nằm ở trang (`night-sky.tsx`); component
 * này chỉ trình bày và gọi callback.
 */

export type LearnView = "list" | "notebook" | "notebookDetail" | "lesson";

/** Thứ tự + khoá i18n của 7 nhịp bài học. */
export const LEARN_BEAT_KEYS = [
  "learnBeatWhy",
  "learnBeatDraw",
  "learnBeatStory",
  "learnBeatAnchors",
  "learnBeatTonight",
  "learnBeatCheck",
  "learnBeatClose",
] as const;
export const LEARN_BEAT_COUNT = LEARN_BEAT_KEYS.length;
export const BEAT_DRAW = 1;
export const BEAT_ANCHORS = 3;
export const BEAT_CHECK = 5;
export const BEAT_CLOSE = 6;

export type LearnPanelProps = {
  view: LearnView;
  progress: LearnProgressState;
  /** Hình đã chiếu cho từng chòm (để vẽ hình nhỏ ở sổ tay). */
  projectedByConst: ReadonlyMap<string, ProjectedFigure>;
  /** Phân hạng "tìm tối nay" theo id bài — cho huy hiệu ở danh sách. */
  tonightBandByLesson: ReadonlyMap<string, "great" | "good" | "low" | "below">;
  /** Bài đang học (view "lesson"). */
  lesson: LearnLesson | null;
  beat: number;
  /** Khả thi tối nay của chòm chính của bài đang học. */
  lessonTonight: LessonTonight | null;
  tz: string;
  viewedTime: Date;
  taskFound: readonly number[];
  taskWrongCount: number;
  taskHintShown: boolean;
  taskRevealed: boolean;
  onExitLearn: () => void;
  onOpenList: () => void;
  onOpenNotebook: () => void;
  onOpenNotebookConst: (constId: string) => void;
  notebookConstId: string | null;
  onStartLesson: (lessonId: string, beat?: number) => void;
  onBeatChange: (beat: number) => void;
  onReplayDraw: () => void;
  onAnchorFocus: (hip: number | null) => void;
  onShowHint: () => void;
  onRevealAnswer: () => void;
  onCompleteLesson: () => void;
  onWatchTonight: () => void;
};

function constName(constId: string, isEnglish: boolean): string {
  const entry = findCatalogEntry(constId);
  if (!entry) return constId;
  return isEnglish ? entry.nameEn : entry.nameVi;
}

function constAltName(constId: string, isEnglish: boolean): string {
  const entry = findCatalogEntry(constId);
  if (!entry) return "";
  return isEnglish ? entry.nameVi : entry.nameEn;
}

/** Hình nối thu nhỏ tĩnh cho sổ tay — cùng phép chiếu với sân khấu. */
function MiniFigure({
  projected,
  dim,
  className,
}: {
  projected: ProjectedFigure;
  dim?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${projected.width} ${projected.height}`}
      className={className}
      aria-hidden
    >
      {projected.orderedSegments.map(([a, b], index) => {
        const pa = projected.points.get(a);
        const pb = projected.points.get(b);
        if (!pa || !pb) return null;
        return (
          <line
            key={index}
            x1={pa.x}
            y1={pa.y}
            x2={pb.x}
            y2={pb.y}
            stroke={dim ? "rgba(150,180,255,0.25)" : "rgba(167,139,250,0.85)"}
            strokeWidth={0.55}
            strokeLinecap="round"
          />
        );
      })}
      {[...projected.points.entries()].map(([hip, point]) => {
        const star = LEARN_STARS[hip];
        if (!star) return null;
        return (
          <circle
            key={hip}
            cx={point.x}
            cy={point.y}
            r={starRadiusForMag(star.magnitude)}
            fill="#FFFFFF"
            opacity={dim ? 0.35 : 0.92}
          />
        );
      })}
    </svg>
  );
}

export function LearnPanel(props: LearnPanelProps) {
  const { view } = props;
  return (
    <section className="rounded-2xl border border-[rgba(167,139,250,0.35)] bg-[#0D1730] p-4">
      {view === "list" && <LearnList {...props} />}
      {view === "notebook" && <LearnNotebook {...props} />}
      {view === "notebookDetail" && <LearnNotebookDetail {...props} />}
      {view === "lesson" && props.lesson && (
        <LearnLessonView {...props} lesson={props.lesson} />
      )}
    </section>
  );
}

function LearnList(p: LearnPanelProps) {
  const t = useTranslations("nightSky");
  const locale = useLocale();
  const isEnglish = locale === "en";
  const { done, total } = numberedProgress(p.progress);
  const clusters: { label: string; lessons: LearnLesson[] }[] = [];
  for (const lesson of LEARN_LESSONS) {
    const label = isEnglish ? lesson.clusterEn : lesson.clusterVi;
    const group = clusters.find((c) => c.label === label);
    if (group) group.lessons.push(lesson);
    else clusters.push({ label, lessons: [lesson] });
  }
  const learnedConsts = [
    ...new Set(LEARN_LESSONS.flatMap((l) => l.constellationIds)),
  ].filter((constId) => constellationLearned(p.progress, constId)).length;

  return (
      <div>
        <div className="flex items-start justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[13px] font-semibold tracking-[0.08em] uppercase">
            <GraduationCap className="size-4 text-[#A78BFA]" />
            {t("learnTitle")}
          </h2>
          <button
            type="button"
            onClick={p.onExitLearn}
            aria-label={t("learnExit")}
            className="max-lg:min-h-11 max-lg:min-w-11 inline-flex size-10 items-center justify-center rounded-full text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="mt-2 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#A78BFA]"
              style={{ width: `${(done / total) * 100}%` }}
            />
          </div>
          <span className="text-xs font-semibold text-slate-200">
            {t("learnProgress", { done, total })}
          </span>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
          {t("learnProgressNote")}
        </p>

        <button
          type="button"
          onClick={p.onOpenNotebook}
          className="mt-3 flex min-h-11 w-full items-center gap-2 rounded-xl border border-[rgba(167,139,250,0.35)] bg-[rgba(167,139,250,0.08)] px-3 text-left text-sm font-semibold text-[#D9CFFF] transition-colors hover:bg-[rgba(167,139,250,0.14)]"
        >
          <BookOpen className="size-4 shrink-0" />
          {t("learnNotebook")}
          <span className="ml-auto text-xs font-medium text-slate-300">
            {learnedConsts}/14
          </span>
        </button>

        {clusters.map((group) => (
          <div key={group.label} className="mt-4">
            <h3 className="text-[11px] font-bold tracking-[0.09em] text-slate-400 uppercase">
              {group.label}
            </h3>
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {group.lessons.map((lesson) => {
                const completed = p.progress.completed.includes(lesson.id);
                const isCurrent = p.progress.current?.lessonId === lesson.id;
                const band = p.tonightBandByLesson.get(lesson.id);
                const goodTonight = band === "great" || band === "good";
                const anchorMissing =
                  lesson.requires &&
                  !p.progress.completed.includes(lesson.requires);
                return (
                  <li key={lesson.id}>
                    <button
                      type="button"
                      onClick={() =>
                        p.onStartLesson(
                          lesson.id,
                          isCurrent ? p.progress.current?.beat : undefined,
                        )
                      }
                      className={cn(
                        "flex min-h-11 w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors",
                        isCurrent
                          ? "border-[rgba(167,139,250,0.6)] bg-[rgba(167,139,250,0.12)]"
                          : "border-white/10 bg-white/[0.04] hover:bg-white/[0.08]",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-7 shrink-0 place-items-center rounded-full border text-[11px] font-bold",
                          completed
                            ? "border-emerald-300/40 bg-emerald-300/15 text-emerald-200"
                            : "border-[rgba(167,139,250,0.4)] bg-[rgba(167,139,250,0.12)] text-[#D9CFFF]",
                        )}
                      >
                        {completed ? (
                          <Check className="size-3.5" aria-hidden />
                        ) : lesson.number !== null ? (
                          lesson.number
                        ) : (
                          <Play className="size-3" aria-hidden />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          {lesson.number !== null &&
                            `${t("learnLessonShort", { n: lesson.number })} · `}
                          {lesson.constellationIds
                            .map((id) => constName(id, isEnglish))
                            .join(" · ")}
                        </span>
                        <span className="block truncate text-[11px] text-slate-400">
                          {isCurrent
                            ? t("learnResumeRow")
                            : anchorMissing
                              ? t("learnRequiresRow")
                              : lesson.constellationIds
                                  .map((id) => constAltName(id, isEnglish))
                                  .join(" · ")}
                        </span>
                      </span>
                      {goodTonight && !completed && (
                        <span className="shrink-0 rounded-full border border-[rgba(167,139,250,0.4)] bg-[rgba(167,139,250,0.15)] px-2 py-0.5 text-[10px] font-bold text-[#D9CFFF]">
                          {t("learnTonightBadge")}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    );
  }

function LearnNotebook(p: LearnPanelProps) {
  const t = useTranslations("nightSky");
  const locale = useLocale();
  const isEnglish = locale === "en";
  // Tiểu Hùng xuất hiện ở cả bài định hướng lẫn Bài 2 — sổ tay
  // liệt kê mỗi chòm một lần (14 chòm).
  const constIds = [...new Set(LEARN_LESSONS.flatMap((l) => l.constellationIds))];
  return (
      <div>
        <button
          type="button"
          onClick={p.onOpenList}
          className="max-lg:min-h-11 inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-slate-300 transition-colors hover:text-white"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          {t("learnAllLessons")}
        </button>
        <h2 className="font-display mt-1 text-xl font-bold">
          {t("learnNotebook")}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">
          {t("learnNotebookNote")}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {constIds.map((constId) => {
            const learned = constellationLearned(p.progress, constId);
            const projected = p.projectedByConst.get(constId);
            return (
              <button
                key={constId}
                type="button"
                disabled={!learned}
                onClick={() => p.onOpenNotebookConst(constId)}
                className={cn(
                  "rounded-xl border p-2.5 text-left",
                  learned
                    ? "border-[rgba(167,139,250,0.35)] bg-[rgba(167,139,250,0.06)] transition-colors hover:bg-[rgba(167,139,250,0.12)]"
                    : "border-white/[0.07] bg-white/[0.02] opacity-60",
                )}
              >
                <div className="flex h-20 items-center justify-center">
                  {learned && projected ? (
                    <MiniFigure
                      projected={projected}
                      className="max-h-20 w-auto max-w-full"
                    />
                  ) : (
                    <Lock className="size-5 text-slate-500" aria-hidden />
                  )}
                </div>
                <div className="mt-1.5 truncate text-[13px] font-semibold">
                  {constName(constId, isEnglish)}
                </div>
                <div className="truncate text-[11px] text-slate-400">
                  {learned
                    ? constAltName(constId, isEnglish)
                    : t("learnLocked")}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

function LearnNotebookDetail(p: LearnPanelProps) {
  const t = useTranslations("nightSky");
  const locale = useLocale();
  const isEnglish = locale === "en";
  const constId = p.notebookConstId;
  if (!constId) return null;
    const projected = p.projectedByConst.get(constId);
    const story = CONSTELLATION_STORIES[constId];
    const lesson = LEARN_LESSONS.find((l) =>
      l.constellationIds.includes(constId),
    );
    const anchors = (lesson?.anchors[constId] ?? [])
      .map(resolveLearnAnchor)
      .filter((a) => a !== null);
    return (
      <div>
        <button
          type="button"
          onClick={p.onOpenNotebook}
          className="max-lg:min-h-11 inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-slate-300 transition-colors hover:text-white"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          {t("learnNotebook")}
        </button>
        <h2 className="font-display mt-1 text-[22px] font-bold">
          {constName(constId, isEnglish)}
        </h2>
        <p className="text-[13px] text-slate-400">
          {constAltName(constId, isEnglish)}
        </p>
        {projected && (
          <div className="mt-3 rounded-xl border border-white/10 bg-[#04081A] p-2">
            <MiniFigure projected={projected} className="w-full" />
          </div>
        )}
        {story && (
          <p className="mt-3 text-[13.5px] leading-relaxed text-slate-200">
            {isEnglish ? story.en : story.vi}
          </p>
        )}
        {anchors.length > 0 && (
          <AnchorRows anchors={anchors} onFocus={p.onAnchorFocus} />
        )}
      </div>
    );
}

/** Hàng sao neo dùng chung (nhịp sao neo + chi tiết sổ tay). */
export function AnchorRows({
  anchors,
  onFocus,
}: {
  anchors: NonNullable<ReturnType<typeof resolveLearnAnchor>>[];
  onFocus?: (hip: number | null) => void;
}) {
  const t = useTranslations("nightSky");
  const locale = useLocale();
  const isEnglish = locale === "en";
  return (
    <div className="mt-3">
      <h4 className="text-[11px] font-bold tracking-[0.09em] text-slate-400 uppercase">
        {t("learnAnchorsTitle")}
      </h4>
      <ul>
        {anchors.map((anchor) => (
          <li key={anchor.hip}>
            <button
              type="button"
              onClick={() => onFocus?.(anchor.hip)}
              className="flex min-h-11 w-full items-center gap-2.5 border-t border-white/[0.06] px-1 py-2 text-left transition-colors first:border-t-0 hover:bg-white/[0.04]"
            >
              <span
                aria-hidden
                className="shrink-0 rounded-full bg-white"
                style={{
                  width: `${Math.max(5, starRadiusForMag(anchor.magnitude) * 3.4)}px`,
                  height: `${Math.max(5, starRadiusForMag(anchor.magnitude) * 3.4)}px`,
                }}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">
                  {isEnglish ? anchor.nameEn : anchor.nameVi}
                </span>
                {(anchor.noteVi || anchor.noteEn) && (
                  <span className="block text-[11px] leading-snug text-slate-400">
                    {isEnglish ? anchor.noteEn : anchor.noteVi}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-right text-[11.5px] text-slate-400">
                {t("learnMag")} <b className="text-slate-100">{anchor.magnitude.toFixed(1)}</b>
                {anchor.distanceLy !== undefined && (
                  <>
                    {" · "}
                    {anchor.distanceApprox ? "≈" : ""}
                    {Math.round(anchor.distanceLy)} {t("learnLy")}
                  </>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Một bài học đang mở: 7 nhịp theo tài liệu cấu trúc đã duyệt. */
function LearnLessonView({
  lesson,
  ...p
}: LearnPanelProps & { lesson: LearnLesson }) {
  const t = useTranslations("nightSky");
  const locale = useLocale();
  const isEnglish = locale === "en";
  const beat = p.beat;
  const completed = p.progress.completed.includes(lesson.id);
  const names = lesson.constellationIds.map((id) => {
    const entry = findCatalogEntry(id);
    return entry ? (isEnglish ? entry.nameEn : entry.nameVi) : id;
  });
  const altNames = lesson.constellationIds.map((id) => {
    const entry = findCatalogEntry(id);
    return entry ? (isEnglish ? entry.nameVi : entry.nameEn) : "";
  });
  const currentTask = lesson.tasks[p.taskFound.length];
  const taskComplete = p.taskRevealed || !currentTask;
  const lastFoundTask =
    p.taskFound.length > 0
      ? lesson.tasks[p.taskFound.length - 1]
      : undefined;

  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={p.onOpenList}
          className="max-lg:min-h-11 inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-slate-300 transition-colors hover:text-white"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          {t("learnAllLessons")}
        </button>
        <button
          type="button"
          onClick={p.onExitLearn}
          aria-label={t("learnExit")}
          className="max-lg:min-h-11 max-lg:min-w-11 inline-flex size-10 items-center justify-center rounded-full text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <h2 className="font-display mt-0.5 text-[22px] leading-tight font-bold">
        {names.join(" · ")}
      </h2>
      <p className="mt-0.5 text-[13px] text-slate-400">
        {altNames.join(" · ")}
        {" · "}
        {lesson.number !== null
          ? t("learnLessonOf", { n: lesson.number, total: NUMBERED_LESSONS.length })
          : t("learnIntroLesson")}
        {" · "}
        {isEnglish ? lesson.clusterEn : lesson.clusterVi}
      </p>

      <p className="mt-2 text-[11px] font-bold tracking-[0.09em] text-[#A78BFA] uppercase">
        {t(LEARN_BEAT_KEYS[beat])}
      </p>

      {/* ——— Nội dung từng nhịp ——— */}
      {beat === 0 && (
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-200">
          {isEnglish ? lesson.whyEn : lesson.whyVi}
        </p>
      )}

      {beat === BEAT_DRAW && (
        <div className="mt-1.5">
          <p className="text-[13.5px] leading-relaxed text-slate-200">
            {t("learnDrawText")}
          </p>
          <button
            type="button"
            onClick={p.onReplayDraw}
            className="max-lg:min-h-11 mt-2.5 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[rgba(167,139,250,0.45)] px-3.5 text-[13px] font-semibold text-[#D9CFFF] transition-colors hover:bg-[rgba(167,139,250,0.12)]"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            {t("learnRedraw")}
          </button>
        </div>
      )}

      {beat === 2 && (
        <div className="mt-1.5 flex flex-col gap-4">
          {lesson.constellationIds.map((constId) => {
            const story = CONSTELLATION_STORIES[constId];
            if (!story) return null;
            return (
              <div key={constId}>
                {lesson.constellationIds.length > 1 && (
                  <h3 className="mb-1 text-[13px] font-bold">
                    {names[lesson.constellationIds.indexOf(constId)]}
                  </h3>
                )}
                <p className="text-[13.5px] leading-relaxed text-slate-200">
                  {isEnglish ? story.en : story.vi}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {beat === BEAT_ANCHORS && (
        <div className="mt-1.5 flex flex-col gap-3">
          {lesson.constellationIds.map((constId) => {
            const anchors = (lesson.anchors[constId] ?? [])
              .map(resolveLearnAnchor)
              .filter((a) => a !== null);
            return (
              <div key={constId}>
                {lesson.constellationIds.length > 1 && (
                  <h3 className="text-[13px] font-bold">
                    {names[lesson.constellationIds.indexOf(constId)]}
                  </h3>
                )}
                <AnchorRows anchors={anchors} onFocus={p.onAnchorFocus} />
              </div>
            );
          })}
          <p className="text-[11px] leading-relaxed text-slate-400">
            {t("learnAnchorsHint")}
          </p>
        </div>
      )}

      {beat === 4 && (
        <div className="mt-1.5">
          <div className="rounded-r-xl border-l-[3px] border-[#A78BFA] bg-[rgba(167,139,250,0.08)] px-3 py-2.5 text-[12.5px] leading-relaxed text-[#DDD3FB]">
            {p.lessonTonight ? (
              <>
                <b className="text-white">
                  {t(
                    p.lessonTonight.band === "great"
                      ? "learnTonightGreat"
                      : p.lessonTonight.band === "good"
                        ? "learnTonightGood"
                        : p.lessonTonight.band === "low"
                          ? "learnTonightLow"
                          : "learnTonightBelow",
                  )}
                </b>{" "}
                {p.lessonTonight.bestTime &&
                  p.lessonTonight.band !== "below" &&
                  t("learnTonightBest", {
                    time: fmtEventTime(p.tz, p.lessonTonight.bestTime, locale, p.viewedTime),
                    alt: fmtDegrees(p.lessonTonight.maxAltDeg),
                  })}{" "}
                {t("learnTonightNow", {
                  alt: fmtDegrees(p.lessonTonight.nowAltDeg),
                  compass: isEnglish
                    ? p.lessonTonight.nowCompassEn
                    : p.lessonTonight.nowCompassVi,
                })}
              </>
            ) : (
              <span className="animate-pulse">{t("learnTonightLoading")}</span>
            )}
          </div>
          <p className="mt-2.5 text-[13.5px] leading-relaxed text-slate-200">
            {isEnglish ? lesson.hopEn : lesson.hopVi}
          </p>
        </div>
      )}

      {beat === BEAT_CHECK && (
        <div className="mt-1.5">
          {currentTask ? (
            <>
              <p className="text-[13.5px] leading-relaxed text-slate-100">
                {isEnglish ? currentTask.promptEn : currentTask.promptVi}
              </p>
              {lesson.tasks.length > 1 && (
                <p className="mt-1 text-[11.5px] font-medium text-slate-400">
                  {t("learnTaskProgress", {
                    done: p.taskFound.length,
                    total: lesson.tasks.length,
                  })}
                </p>
              )}
              {p.taskWrongCount > 0 && (
                <p className="mt-2 text-[12.5px] text-amber-200/90" aria-live="polite">
                  {t("learnTaskWrong")}
                </p>
              )}
              {!p.taskHintShown ? (
                <button
                  type="button"
                  onClick={p.onShowHint}
                  className="max-lg:min-h-11 mt-2.5 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/15 px-3.5 text-[13px] font-semibold text-slate-200 transition-colors hover:bg-white/[0.07)]"
                >
                  <Lightbulb className="size-3.5" aria-hidden />
                  {t("learnTaskHintBtn")}
                </button>
              ) : (
                <>
                  <p className="mt-2.5 rounded-xl bg-white/[0.05] px-3 py-2 text-[12.5px] leading-relaxed text-slate-200">
                    {isEnglish ? currentTask.hintEn : currentTask.hintVi}
                  </p>
                  <button
                    type="button"
                    onClick={p.onRevealAnswer}
                    className="max-lg:min-h-11 mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/15 px-3.5 text-[13px] font-semibold text-slate-200 transition-colors hover:bg-white/[0.07)]"
                  >
                    <Eye className="size-3.5" aria-hidden />
                    {t("learnTaskReveal")}
                  </button>
                </>
              )}
            </>
          ) : (
            <p className="text-[13.5px] leading-relaxed text-emerald-200">
              {t("learnTaskAllDone")}
            </p>
          )}
          {lastFoundTask && (
            <p className="mt-2.5 rounded-xl border border-[rgba(255,216,77,0.3)] bg-[rgba(255,216,77,0.07)] px-3 py-2 text-[12.5px] leading-relaxed text-[#F3E5B8]">
              {isEnglish ? lastFoundTask.factEn : lastFoundTask.factVi}
            </p>
          )}
          {p.taskRevealed && currentTask && (
            <p className="mt-2.5 text-[12.5px] leading-relaxed text-slate-300">
              {t("learnTaskRevealedNote")}
            </p>
          )}
        </div>
      )}

      {beat === BEAT_CLOSE && (
        <div className="mt-1.5">
          {completed ? (
            <>
              <p className="flex items-center gap-2 text-[14px] font-semibold text-emerald-200">
                <Check className="size-4" aria-hidden />
                {t("learnCompletedTitle")}
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate-300">
                {t("learnCompletedBody")}
              </p>
              <div className="mt-3 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={p.onWatchTonight}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#A78BFA] px-4 text-sm font-bold text-[#160B2E] transition hover:brightness-105"
                >
                  <Telescope className="size-4" aria-hidden />
                  {t("learnWatchTonight")}
                </button>
                {(lesson.deepSkyIds ?? []).map((dsoId) => {
                  const target = skyTargetForCatalogId(dsoId);
                  const entry = findCatalogEntry(dsoId);
                  if (!target || !entry) return null;
                  return (
                    <Link
                      key={dsoId}
                      href={`/space-map?object=${target}`}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 px-4 text-sm font-semibold text-slate-100 transition-colors hover:bg-white/[0.07)]"
                    >
                      {t("linkDeepSky")} · {isEnglish ? entry.nameEn : entry.nameVi}
                      <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  );
                })}
                <button
                  type="button"
                  onClick={p.onOpenList}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 px-4 text-sm font-semibold text-slate-100 transition-colors hover:bg-white/[0.07)]"
                >
                  {t("learnAllLessons")}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-[13.5px] leading-relaxed text-slate-200">
                {t("learnCloseText")}
              </p>
              <button
                type="button"
                onClick={p.onCompleteLesson}
                className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#A78BFA] px-4 text-sm font-bold text-[#160B2E] transition hover:brightness-105"
              >
                <Check className="size-4" aria-hidden />
                {t("learnCompleteBtn")}
              </button>
            </>
          )}
        </div>
      )}

      {/* ——— Điều hướng nhịp ——— */}
      {beat < BEAT_CLOSE && (
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            disabled={beat === 0}
            onClick={() => p.onBeatChange(beat - 1)}
            className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-white/12 px-3.5 text-[13.5px] font-semibold text-slate-100 transition-colors hover:bg-white/[0.06)] disabled:pointer-events-none disabled:opacity-35"
          >
            <ArrowLeft className="size-4" aria-hidden />
            {t("learnPrev")}
          </button>
          <button
            type="button"
            disabled={beat === BEAT_CHECK && !taskComplete}
            onClick={() => p.onBeatChange(beat + 1)}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#A78BFA] px-4 text-[13.5px] font-bold text-[#160B2E] transition hover:brightness-105 disabled:pointer-events-none disabled:opacity-40"
          >
            {t("learnNext")}
            <ArrowRight className="size-4" aria-hidden />
          </button>
        </div>
      )}
      <div className="mt-3 flex justify-center gap-[5px]" aria-hidden>
        {LEARN_BEAT_KEYS.map((key, index) => (
          <span
            key={key}
            className={cn(
              "h-1.5 rounded-full",
              index === beat
                ? "w-[18px] bg-[#A78BFA]"
                : index < beat
                  ? "w-1.5 bg-[rgba(167,139,250,0.45)]"
                  : "w-1.5 bg-white/[0.18]",
            )}
          />
        ))}
      </div>
    </div>
  );
}
